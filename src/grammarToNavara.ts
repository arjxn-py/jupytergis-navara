import {
  type FeatureColor,
  type FeatureColorAccessor,
  type FeatureNumberAccessor,
  grammarToFeatureStyle,
} from '@jupytergis/base';
import type { IGrammarLayer, IGrammarSymbologyState } from '@jupytergis/schema';
import { Color } from '@navaramap/three';

export type NavaraMaterialKind = 'polygon' | 'polyline' | 'point';

/** What a Navara `evaluate()` callback may return for one feature. */
export interface INavaraFeatureStyle {
  color?: Color;
  opacity?: number;
  width?: number;
  size?: number;
  height?: number;
  extrudedHeight?: number;
}

/**
 * One Navara vector layer. Fill, outline and points are separate layers over
 * the same source, so each can take its own colour per feature.
 */
export interface INavaraVectorLayerSpec {
  kind: NavaraMaterialKind;
  material: Record<string, unknown>;
  /** Colour alpha of a constant colour; the layer opacity multiplies it. */
  alpha: number;
  evaluate?: (
    properties: Record<string, unknown>,
    opacity: number,
  ) => INavaraFeatureStyle;
}

const DEFAULT_FILL: FeatureColor = [255, 255, 255, 102];
const DEFAULT_STROKE: FeatureColor = [51, 153, 204, 255];
const DEFAULT_STROKE_WIDTH = 1.25;
const DEFAULT_RADIUS = 5;

function toNavaraColor([r, g, b]: FeatureColor): Color {
  return new Color().setRGB(r / 255, g / 255, b / 255);
}

function evaluate<T>(
  accessor: T | ((feature: unknown) => T),
  feature: unknown,
): T {
  return typeof accessor === 'function'
    ? (accessor as (feature: unknown) => T)(feature)
    : accessor;
}

const isConstant = (accessor: unknown) => typeof accessor !== 'function';

/**
 * Feature attributes the data-driven scales read, so Navara decodes only
 * those. Undefined when a scale reads attributes it does not declare.
 */
export function grammarFields(
  state: IGrammarSymbologyState | undefined,
): string[] | undefined {
  const fields = new Set<string>();
  for (const layer of state?.layers ?? []) {
    for (const rule of layer.rules) {
      const dataDriven = rule.mappings.some(
        ({ scale }) => !scale.scheme.startsWith('constant'),
      );
      if (!dataDriven) {
        continue;
      }
      if (!rule.fields?.length) {
        return undefined;
      }
      rule.fields.forEach((field) => fields.add(field));
    }
  }
  return [...fields];
}

type Geometry = 'Point' | 'LineString' | 'Polygon';

/**
 * The grammar that applies to one geometry type. Navara draws each geometry
 * type as its own layer, so a geometry-type guard is resolved here instead of
 * per feature. Returns undefined when no grammar layer applies.
 */
function forGeometry(
  state: IGrammarSymbologyState,
  geometry: Geometry,
): IGrammarSymbologyState | undefined {
  const matches = (when: IGrammarLayer['when']) =>
    (when ?? []).every(
      (p) => p.type === 'geometryType' && p.value === geometry,
    );

  const layers = state.layers
    .filter((layer) => matches(layer.when))
    .map((layer) => ({
      ...layer,
      when: undefined,
      rules: layer.rules
        .filter((rule) => matches(rule.when))
        .map((rule) => ({ ...rule, when: undefined })),
    }));
  return layers.length ? { ...state, layers } : undefined;
}

/**
 * Compile a grammar symbology state to Navara vector layers, bottom to top:
 * polygon fill, polygon outline, line, point.
 *
 * Reuses the deck.gl accessors, so constant and data-driven scales mean the
 * same thing on every renderer. Constants go on the material; anything that
 * varies per feature goes through a Navara feature evaluator.
 */
export function grammarToNavaraLayers(
  state: IGrammarSymbologyState | undefined,
  data: unknown,
): INavaraVectorLayerSpec[] {
  const accessorsFor = (geometry: Geometry) => {
    const filtered = state?.layers?.length
      ? forGeometry(state, geometry)
      : state;
    if (state?.layers?.length && !filtered) {
      return undefined;
    }
    const a = grammarToFeatureStyle(filtered, data);
    return {
      fill: (a.getFillColor ?? DEFAULT_FILL) as FeatureColorAccessor,
      stroke: (a.getLineColor ?? DEFAULT_STROKE) as FeatureColorAccessor,
      width: (a.getLineWidth ?? DEFAULT_STROKE_WIDTH) as FeatureNumberAccessor,
      radius: (a.getPointRadius ?? DEFAULT_RADIUS) as FeatureNumberAccessor,
      elevation: a.getElevation,
    };
  };

  const colorStyle = (
    accessor: FeatureColorAccessor,
    feature: unknown,
    opacity: number,
  ) => {
    const color = evaluate(accessor, feature);
    return {
      color: toNavaraColor(color),
      opacity: opacity * ((color[3] ?? 255) / 255),
    };
  };

  const constant = (accessor: FeatureColorAccessor) =>
    isConstant(accessor)
      ? {
          material: { color: toNavaraColor(accessor as FeatureColor) },
          alpha: ((accessor as FeatureColor)[3] ?? 255) / 255,
        }
      : { material: {}, alpha: 1 };

  const outline = (
    a: NonNullable<ReturnType<typeof accessorsFor>>,
    geometryTypes: string[],
  ): INavaraVectorLayerSpec => {
    const { stroke, width } = a;
    const strokeConstant = constant(stroke);
    return {
      kind: 'polyline',
      material: {
        ...strokeConstant.material,
        ...(isConstant(width) ? { width } : {}),
        clampToGround: true,
        geometryTypes,
      },
      alpha: strokeConstant.alpha,
      evaluate:
        isConstant(stroke) && isConstant(width)
          ? undefined
          : (properties, opacity) => {
              const feature = { properties };
              return {
                ...colorStyle(stroke, feature, opacity),
                width: evaluate(width, feature),
              };
            },
    };
  };

  const specs: INavaraVectorLayerSpec[] = [];

  const polygon = accessorsFor('Polygon');
  if (polygon) {
    const { fill, elevation } = polygon;
    const fillConstant = constant(fill);
    specs.push(
      {
        kind: 'polygon',
        material: {
          ...fillConstant.material,
          ...(elevation === null
            ? { clampToGround: true }
            : { clampToGround: false, height: 0, depthPrePass: true }),
        },
        alpha: fillConstant.alpha,
        evaluate:
          isConstant(fill) && elevation === null
            ? undefined
            : (properties, opacity) => {
                const feature = { properties };
                return {
                  ...colorStyle(fill, feature, opacity),
                  ...(elevation === null
                    ? {}
                    : {
                        height: 0,
                        extrudedHeight: evaluate(elevation, feature) ?? 0,
                      }),
                };
              },
      },
      outline(polygon, ['polygon']),
    );
  }

  const line = accessorsFor('LineString');
  if (line) {
    specs.push(outline(line, ['line']));
  }

  const point = accessorsFor('Point');
  if (point) {
    const { fill, radius } = point;
    const fillConstant = constant(fill);
    specs.push({
      kind: 'point',
      material: {
        ...fillConstant.material,
        ...(isConstant(radius) ? { size: 2 * (radius as number) } : {}),
        sizeInMeters: false,
        declutter: false,
      },
      alpha: fillConstant.alpha,
      evaluate:
        isConstant(fill) && isConstant(radius)
          ? undefined
          : (properties, opacity) => {
              const feature = { properties };
              return {
                ...colorStyle(fill, feature, opacity),
                size: 2 * evaluate(radius, feature),
              };
            },
    });
  }

  return specs;
}
