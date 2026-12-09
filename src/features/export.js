import { buildExportFilename, buildStandaloneHtml } from '../core/document.js';
import { dataUrlToBlob, formatBytes, getImageFormat } from '../core/image.js';
import { themeVariables } from '../core/theme-config.js';

const IMAGE_WIDTH = 860;
const CSS_PATHS = ['../../styles/tokens.css', '../../styles/document.css'];
let cssPromise = null;

export function loadDocumentCss() {
  if (!cssPromise) {
    cssPromise = Promise.all(
      CSS_PATHS.map(function (path) {
        return fetch(new URL(path, import.meta.url)).then(function (response) {
          if (!response.ok) throw new Error('样式文件加载失败');
          return response.text();
        });
      }),
    )
      .then(function (parts) {
        return parts.join('\n');
      })
      .catch(function (error) {
        cssPromise = null;
        throw error;
      });
  }
  return cssPromise;
}

export function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(String(text)).catch(function () {
      return legacyCopy(String(text));
    });
  }
  return Promise.resolve().then(function () {
    return legacyCopy(String(text));
  });
}

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '-9999px';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, area.value.length);
  const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('复制失败，请手动选择文本');
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1500);
}

function waitForImages(root) {
  const images = Array.from(root.querySelectorAll('img'));
  return Promise.all(
    images.map(function (image) {
      if (image.complete && image.naturalWidth > 0) return Promise.resolve();
      return new Promise(function (resolve) {
        let settled = false;
        const finish = function () {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(finish, 5000);
        image.addEventListener('load', finish, { once: true });
        image.addEventListener('error', finish, { once: true });
      });
    }),
  );
}

function readImageSize(dataUrl, fallbackWidth, fallbackHeight) {
  return new Promise(function (resolve) {
    const image = new Image();
    image.onload = function () {
      resolve({
        width: image.naturalWidth || fallbackWidth,
        height: image.naturalHeight || fallbackHeight,
      });
    };
    image.onerror = function () {
      resolve({ width: fallbackWidth, height: fallbackHeight });
    };
    image.src = dataUrl;
  });
}

function writeClipboardBlob(blob) {
  if (!navigator.clipboard || typeof ClipboardItem !== 'function') {
    return Promise.reject(new Error('当前浏览器不支持复制图片'));
  }
  const item = new ClipboardItem({ [blob.type]: blob });
  return navigator.clipboard.write([item]);
}

function convertToPng(blob) {
  if (typeof createImageBitmap !== 'function') {
    return Promise.reject(new Error('当前浏览器不支持图片转换'));
  }
  return createImageBitmap(blob).then(function (bitmap) {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法创建图片画布');
    context.drawImage(bitmap, 0, 0);
    if (typeof bitmap.close === 'function') bitmap.close();

    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (value) {
        if (value) resolve(value);
        else reject(new Error('图片转换失败'));
      }, 'image/png');
    });
  });
}

export function createExporter(options) {
  const document = options.document;
  const window = options.window;
  const preview = options.preview;
  const getTitle = options.getTitle;
  const getMarkdown = options.getMarkdown;
  const getTheme = options.getTheme;

  function getPreviewHtml() {
    return preview.getExportHtml();
  }

  function themeOverrideCss(config) {
    if (!config) return '';
    const light = themeVariables(config, 'light');
    const dark = themeVariables(config, 'dark');
    const block = function (variables) {
      return Object.entries(variables)
        .map(function (entry) {
          return '  ' + entry[0] + ': ' + entry[1] + ';';
        })
        .join('\n');
    };
    return [
      ':root {',
      block(light),
      '}',
      ':root[data-theme="dark"] {',
      block(dark),
      '}',
    ].join('\n');
  }

  function buildHtml() {
    const standalone =
      typeof options.getStandaloneHtml === 'function' ? options.getStandaloneHtml() : null;
    if (standalone) return Promise.resolve(standalone);
    return loadDocumentCss().then(function (css) {
      const config = options.getThemeConfig ? options.getThemeConfig() : null;
      const override = themeOverrideCss(config);
      return buildStandaloneHtml({
        title: getTitle(),
        html: getPreviewHtml(),
        css: override ? css + '\n' + override : css,
        theme: getTheme(),
        lang: 'zh-CN',
      });
    });
  }

  function htmlBlob(html) {
    return new Blob([html], { type: 'text/html;charset=utf-8' });
  }

  function markdownBlob(markdown) {
    return new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  }

  function downloadHtml() {
    return buildHtml().then(function (html) {
      const filename = buildExportFilename(getTitle(), 'html');
      const blob = htmlBlob(html);
      downloadBlob(blob, filename);
      return { filename: filename, bytes: blob.size };
    });
  }

  function copyHtml() {
    return buildHtml().then(function (html) {
      return copyText(html).then(function () {
        return { message: 'HTML 代码已复制' };
      });
    });
  }

  function downloadMarkdown() {
    const markdown = getMarkdown();
    const filename = buildExportFilename(getTitle(), 'md');
    const blob = markdownBlob(markdown);
    downloadBlob(blob, filename);
    return Promise.resolve({ filename: filename, bytes: blob.size });
  }

  function copyMarkdown() {
    return copyText(getMarkdown()).then(function () {
      return { message: 'Markdown 已复制' };
    });
  }

  function createStage() {
    const stage = document.createElement('div');
    stage.className = 'export-stage';
    stage.setAttribute('aria-hidden', 'true');

    const article = document.createElement('article');
    article.className = 'markdown-body';
    article.innerHTML = getPreviewHtml();
    stage.append(article);
    document.body.append(stage);

    const ready =
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();

    return ready
      .then(function () {
        return waitForImages(stage);
      })
      .then(function () {
        return stage;
      })
      .catch(function (error) {
        stage.remove();
        throw error;
      });
  }

  function renderImage(formatName) {
    const format = getImageFormat(formatName);
    if (format.id !== formatName) {
      return Promise.reject(new Error('不支持的图片格式'));
    }
    if (!window.htmlToImage) {
      return Promise.reject(new Error('图片导出组件未加载'));
    }

    return createStage().then(function (stage) {
      const width = IMAGE_WIDTH;
      const height = Math.max(320, Math.ceil(stage.getBoundingClientRect().height));
      const paper =
        getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#ffffff';
      const baseOptions = {
        width: width,
        height: height,
        backgroundColor: paper,
        cacheBust: true,
        style: {
          position: 'static',
          top: '0',
          left: '0',
          margin: '0',
          width: width + 'px',
          height: height + 'px',
          zIndex: '0',
        },
        filter: function (node) {
          return !(node instanceof window.HTMLElement && node.dataset.exportIgnore === 'true');
        },
      };

      let task;
      if (format.id === 'svg') {
        task = window.htmlToImage.toSvg(stage, baseOptions);
      } else if (format.id === 'jpeg') {
        task = window.htmlToImage.toJpeg(
          stage,
          Object.assign({}, baseOptions, { pixelRatio: 2, quality: 0.94 }),
        );
      } else {
        task = window.htmlToImage.toPng(
          stage,
          Object.assign({}, baseOptions, { pixelRatio: 2 }),
        );
      }

      return task
        .then(function (dataUrl) {
          const blob = dataUrlToBlob(dataUrl);
          const sizeTask =
            format.id === 'svg'
              ? Promise.resolve({ width: width, height: height })
              : readImageSize(dataUrl, width, height);
          return sizeTask.then(function (size) {
            return {
              format: format.id,
              label: format.label,
              dataUrl: dataUrl,
              blob: blob,
              width: size.width,
              height: size.height,
              bytes: blob.size,
            };
          });
        })
        .finally(function () {
          stage.remove();
        });
    });
  }

  function downloadImage(formatName) {
    return renderImage(formatName).then(function (result) {
      const extension = result.format === 'jpeg' ? 'jpg' : result.format;
      const filename = buildExportFilename(getTitle(), extension);
      downloadBlob(result.blob, filename);
      return {
        filename: filename,
        bytes: result.bytes,
        width: result.width,
        height: result.height,
        format: result.format,
      };
    });
  }

  function copyImage(formatName) {
    return renderImage(formatName).then(function (result) {
      if (result.format === 'svg') {
        return writeClipboardBlob(result.blob)
          .then(function () {
            return { message: 'SVG 图片已复制' };
          })
          .catch(function () {
            return result.blob.text().then(function (svg) {
              return copyText(svg).then(function () {
                return { message: 'SVG 代码已复制' };
              });
            });
          });
      }

      return writeClipboardBlob(result.blob)
        .then(function () {
          return { message: result.label + ' 图片已复制' };
        })
        .catch(function () {
          if (result.format === 'jpeg') {
            return convertToPng(result.blob)
              .then(writeClipboardBlob)
              .then(function () {
                return { message: 'JPEG 已转换为 PNG 复制' };
              })
              .catch(function () {
                throw new Error('当前浏览器不支持复制图片，请先保存。');
              });
          }
          throw new Error('当前浏览器不支持复制图片，请先保存。');
        });
    });
  }

  return {
    buildHtml: buildHtml,
    downloadHtml: downloadHtml,
    copyHtml: copyHtml,
    downloadMarkdown: downloadMarkdown,
    copyMarkdown: copyMarkdown,
    renderImage: renderImage,
    downloadImage: downloadImage,
    copyImage: copyImage,
    getPreviewHtml: getPreviewHtml,
    formatBytes: formatBytes,
  };
}
