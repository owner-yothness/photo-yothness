const { randomBytes } = require('crypto');
const { writeFile, writeFileSync } = require('fs');
var path = require('path');
var { Plugin } = require('webpack');
var w = require('webpack');
const v = randomBytes(8).toString('hex')

const TerserPlugin = require('terser-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');


const nth_identifier = {
  get(n) {
    const chars = '$abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_';
    const charsWithNumbers = chars + '0123456789';
    let result = '';

    result = chars[n % chars.length];
    n = Math.floor(n / chars.length);

    while (n > 0) {
      n--;
      result += charsWithNumbers[n % charsWithNumbers.length];
      n = Math.floor(n / charsWithNumbers.length);
    }

    return result;
  },

  reset() { },
  sort() { },
  consider() { }
};
let a = 0xff

writeFileSync("../out.json", JSON.stringify({
  v
}))

/**
 * @returns {w.Configuration}
 */
module.exports = (e) => ({
  target: ['web', 'es5'],
  entry: {
    widgets: './apps/widgets/index.ts',
    base: './apps/main/index.ts',
    "auth": './apps/auth/index.ts'
  },
  output: {
    chunkLoadingGlobal: "base_" + v.toString(32),
    path: path.resolve(__dirname, '..', "public", "_"),
    filename: `${v}/js/[name]/main.js`,
    chunkFilename: (pathData) => {
      const chunkIdentifier = String(pathData.chunk.id || pathData.chunk.name);
      const idHash32 = Buffer.from(chunkIdentifier, "utf8").toString("base64url")
      const contenthash = String(pathData.chunk.hash || (a++).toString(16));
      const Id = Buffer.from(contenthash, "hex").toString("base64url")

      return `ck/m=${Id}/ei=${idHash32}.js`;
    },
    hashFunction: 'sha256',
    environment: {
      arrowFunction: false,
      const: false,
      destructuring: false,
      forOf: false,
      optionalChaining: false,
      templateLiteral: false
    },
  },
  optimization: {
    chunkIds: 'deterministic',
  },
  plugins: [
    new w.DefinePlugin({
      isDev: e.WEBPACK_SERVE
    }),
    new MiniCssExtractPlugin({
      filename: `${v}/ss/[name].css`,
      chunkFilename: (pathData) => {
        const chunkIdentifier = String(pathData.chunk.id || pathData.chunk.name);
        const idHash32 = Buffer.from(chunkIdentifier, "utf8").toString("base64url")
        const contenthash = String(pathData.chunk.hash || (a++).toString(16));
        const Id = Buffer.from(contenthash, "hex").toString("base64url")

        return `ck/m=${Id}/ei=${idHash32}&css=1.css`;
      },
    }),
    ...(e.WEBPACK_SERVE ? [] : [
      new TerserPlugin({
        terserOptions: {
          ecma: 5,
          mangle: {
            nth_identifier,
            properties: {
              regex: /^_|_$/,
              nth_identifier
            },
          },
        },
      })
    ])
  ],
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        exclude: /node_modules/,
        use: 'ts-loader'
      },
      {
        test: /\.s[ac]ss$/i,
        use: [MiniCssExtractPlugin.loader, "css-loader",
        {
          loader: 'postcss-loader',
          options: {
            postcssOptions: {
              plugins: [
                [
                  'postcss-preset-env',
                  {
                    stage: 2,

                    autoprefixer: {
                      grid: false,
                      flexbox: 'no-2009',
                      cascade: true,
                    },

                    features: {
                      'nesting-rules': true,
                      'custom-media-queries': true,
                      'media-query-ranges': true,
                      'has-pseudo-class': {
                        preserve: true,
                      },
                      'focus-visible-pseudo-class': {
                        preserve: true,
                      },
                      'is-pseudo-class': {
                        preserve: true,
                      },
                    },
                  },
                ],
              ],
            },
          },
        }, "sass-loader"],
      },
      {
        test: /\.css$/i,
        use: ["style-loader", "css-loader"],
      },
    ]
  },
  resolve: {
    extensions: ['.ts', '.tsx', '.js']
  },
  devtool: e.WEBPACK_SERVE ? 'inline-source-map' : false,
  devServer: {
    static: {
      directory: path.join(__dirname, 'public')
    },
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
      "Access-Control-Allow-Headers": "X-Requested-With, content-type, Authorization",
      "Cross-Origin-Resource-Policy": "cross-origin",

      //"Cross-Origin-Embedder-Policy": "credentialless" // ou comente se estiver quebrando mídias externas

    },
    allowedHosts: 'all',
    port: 8080,
    historyApiFallback: true
  }
});
