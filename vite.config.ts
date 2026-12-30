import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
// import viteCompression from 'vite-plugin-compression'
import { compression } from 'vite-plugin-compression2'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 加载对应的环境
  const env = loadEnv(mode, process.cwd())
  const isProd = mode === 'production'
  return {
    // 1、部署基础路径
    base: env.VITE_PUBLIC_PATH || '/',
    // 2、配置插件
    plugins: [
      vue(),
      vueJsx(),
      vueDevTools(),
      // 自动导入
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia'],
        dts: 'src/types/auto-imports.d.ts',
        resolvers: [ElementPlusResolver({ importStyle: false })],
      }),
      // 自动注册组件
      Components({
        dirs: ['src/components'],
        dts: 'src/types/components.d.ts',
        resolvers: [ElementPlusResolver({ importStyle: false })],
      }),
      // 生产环境开始Gzip压缩
      // viteCompression({ -- 这是旧版本写法
      //   verbose: true,
      //   disable: !isProd,
      //   threshold: 10240,
      //   algorithm: 'gzip',
      //   ext: '.gz',
      // }),
      isProd &&
        compression({
          algorithms: ['gzip'], // 替代原来的 algorithm: 'gzip'，支持同时传 ['gzip', 'brotliCompress']
          threshold: 10240, // 超过 10KB 才压缩（保持不变）
          deleteOriginalAssets: false, // 保留原始未压缩文件作为回退（默认即为 false）
        }),
    ],
    // 3、路径解析与别名
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
      // 导入时想要省略的扩展名列表
      extensions: ['.mjs', '.js', '.ts', '.jsx', '.json', '.vue'],
    },
    // 4、CSS预处理配置
    css: {
      preprocessorOptions: {
        less: {},
        scss: {},
      },
    },
    // 5、开发服务器与跨域代理
    server: {
      host: '0.0.0.0',
      port: 3000,
      open: true,
      cors: true,
      proxy: {
        // 匹配以 /api开头的请求
        '/api': {
          target: env.VITE_API_BASE_URL || 'http://localhost:8080',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''), // 去掉路径前缀（视后端接口而定）
        },
      },
    },
    // 6、依赖预构建优化
    optimizeDeps: {
      include: ['vue', 'vue-router', 'pinia', 'axios'],
    },
    // 7、生产环境打包配置
    build: {
      target: 'es2015',
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      chunkSizeWarningLimit: 1500, // 单个chunk警告阈值大至 1500kb
      rolldownOptions: {
        output: {
          // 静态资源分类打包--写法1
          chunkFileNames: 'assets/js/[name]-[hash].js',
          entryFileNames: 'assets/js/[name]-[hash].js',
          // assetFileNames: 'assets/[ext]/[name]-[hash].[ext]',
          // 静态资源分类打包--写法2
          assetFileNames: (assetInfo) => {
            const fileName = assetInfo.names?.[0] || assetInfo.name || ''
            const ext = fileName.split('.').pop()?.toLowerCase() || ''
            // 放图片
            if (/\.(png|jpe?g|gif|svg|webp|ico)$/i.test(fileName)) {
              return 'assets/images/[name]-[hash].[ext]'
            }
            // 放字体
            if (/\.(woff2?|eot|ttf|otf|)$/.test(fileName)) {
              return 'assets/fonts/[name]-[hash].[ext]'
            }
            // css等其他资源保留后缀分类
            return `assets/${ext || '[ext]'}/[name]-[hash].[ext]`
          },
          // Vite8已经移除manualChunks--手动拆包-将node_modules 中的大型依赖包独立打包，利用浏览器缓存机制
          codeSplitting: {
            groups: [
              {
                //加上 debugName 消除 Rolldown 构建警告
                debugName: 'vendor-chunks',
                name(id) {
                  if (id.includes('node_modules')) {
                    // return id.toString().split('node_modules/')[1].split('/')[0].toString()
                    const match = id.match(
                      /node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(@[^/]+\/[^/]+|[^/]+)/,
                    )
                    if (match) {
                      return match[1].replace(/^@/, '').replace(/\//g, '-')
                    }
                    return 'vendor'
                  }
                },
              },
            ],
          },
          minify: {
            compress: {
              dropConsole: isProd,
              dropDebugger: isProd,
            },
          },
        },
      },
    },
  }
})
