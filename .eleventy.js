export default function(eleventyConfig) {

    eleventyConfig.addLayoutAlias('default', 'layouts/default.html');

    eleventyConfig.addPassthroughCopy('site/css');
    eleventyConfig.addPassthroughCopy('site/js');
    eleventyConfig.addPassthroughCopy('site/img');
    eleventyConfig.addPassthroughCopy({
      'node_modules/qrcode-generator/dist/qrcode.mjs': 'js/qrcode.js',
      'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2': 'fonts/anton.woff2',
      'node_modules/@fontsource/anton/files/anton-latin-ext-400-normal.woff2': 'fonts/anton-ext.woff2',
      'node_modules/@fontsource/overpass/files/overpass-latin-400-normal.woff2': 'fonts/overpass.woff2',
      'node_modules/@fontsource/overpass/files/overpass-latin-700-normal.woff2': 'fonts/overpass-bold.woff2',
    });

    return {
      templateFormats: ["html","md"],
      dir:{
        input:'site'
      }
    }
  };
