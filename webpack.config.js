const path = require('path');
const rspack = require('@rspack/core');

// Navara starts its workers from scripts in its dist/assets folder, by URL,
// and each worker fetches its wasm next to itself under the original name.
module.exports = {
  module: {
    rules: [
      {
        test: /@navaramap[\\/]three[\\/]dist[\\/]assets[\\/][^\\/]+\.js$/,
        type: 'asset/resource',
      },
      {
        test: /\.wasm$/,
        type: 'asset/resource',
      },
    ],
  },
  plugins: [
    new rspack.CopyRspackPlugin({
      patterns: [
        {
          from: path
            .resolve(
              path.dirname(require.resolve('@navaramap/three')),
              'assets/*.wasm',
            )
            .replace(/\\/g, '/'),
          to: '[name][ext]',
        },
      ],
    }),
  ],
};
