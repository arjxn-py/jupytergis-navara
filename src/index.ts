import { IJupyterGISMapAdapterRegistry } from '@jupytergis/base';
import type {
  JupyterFrontEnd,
  JupyterFrontEndPlugin,
} from '@jupyterlab/application';

import { NAVARA_FEATURES } from './features';

const plugin: JupyterFrontEndPlugin<void> = {
  id: 'jupytergis-navara:plugin',
  description: 'Navara 3D globe renderer for JupyterGIS.',
  autoStart: true,
  requires: [IJupyterGISMapAdapterRegistry],
  activate: (
    _app: JupyterFrontEnd,
    registry: IJupyterGISMapAdapterRegistry,
  ): void => {
    registry.register('navara', {
      features: NAVARA_FEATURES,
      load: async () => (await import('./navaraAdapter')).NavaraAdapter,
    });
  },
};

export default plugin;
