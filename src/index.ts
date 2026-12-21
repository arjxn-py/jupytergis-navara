import { IJupyterGISMapAdapterRegistry } from '@jupytergis/base';
import type { IJupyterGISModel } from '@jupytergis/schema';
import type {
  JupyterFrontEnd,
  JupyterFrontEndPlugin,
} from '@jupyterlab/application';
import { ISettingRegistry } from '@jupyterlab/settingregistry';

import { NAVARA_FEATURES } from './features';

const plugin: JupyterFrontEndPlugin<void> = {
  id: 'jupytergis-navara:plugin',
  description: 'Navara 3D globe renderer for JupyterGIS.',
  autoStart: true,
  requires: [IJupyterGISMapAdapterRegistry],
  optional: [ISettingRegistry],
  activate: (
    _app: JupyterFrontEnd,
    registry: IJupyterGISMapAdapterRegistry,
    settingRegistry: ISettingRegistry | null,
  ): void => {
    const settings = settingRegistry?.load(plugin.id).catch((reason) => {
      console.error('jupytergis-navara: could not load settings', reason);
      return undefined;
    });
    registry.register('navara', {
      features: NAVARA_FEATURES,
      load: async () => {
        const { NavaraAdapter } = await import('./navaraAdapter');
        const loaded = await settings;
        return class extends NavaraAdapter {
          constructor(model: IJupyterGISModel) {
            super(model, loaded);
          }
        };
      },
    });
  },
};

export default plugin;
