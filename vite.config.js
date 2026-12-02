import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function geminiApiLocalPlugin(env) {
  const attachMiddleware = (middlewares) => {
    middlewares.use('/api/gemini', async (req, res) => {
      const apiKey = (
        env.GEMINI_API_KEY ||
        env.VITE_GEMINI_API_KEY ||
        process.env.GEMINI_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        ''
      ).trim()
      const defaultModel = (
        env.GEMINI_MODEL ||
        env.VITE_GEMINI_MODEL ||
        process.env.GEMINI_MODEL ||
        process.env.VITE_GEMINI_MODEL ||
        'gemini-2.5-flash'
      ).trim()

      const sendJson = (status, payload) => {
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(payload))
      }

      if (req.method === 'GET') {
        return sendJson(200, { configured: Boolean(apiKey), model: defaultModel })
      }

      if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST')
        return sendJson(405, { error: { message: 'Método no permitido' } })
      }

      if (!apiKey) {
        return sendJson(500, {
          error: { message: 'GEMINI_API_KEY no está configurada en el archivo .env.' },
        })
      }

      try {
        const chunks = []
        for await (const chunk of req) {
          chunks.push(chunk)
        }
        const rawBody = Buffer.concat(chunks).toString('utf-8')
        const body = rawBody ? JSON.parse(rawBody) : {}
        const { contents, systemInstruction, tools, toolConfig, model } = body
        const targetModel = (model || defaultModel).trim()

        const upstream = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents, systemInstruction, tools, toolConfig }),
          }
        )

        const data = await upstream.json().catch(() => ({}))
        return sendJson(upstream.status, data)
      } catch (err) {
        return sendJson(500, {
          error: { message: err?.message || 'Error interno al comunicarse con Gemini API' },
        })
      }
    })
  }

  return {
    name: 'gemini-api-local-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const geminiApiKey = (
    env.GEMINI_API_KEY ||
    env.VITE_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ''
  ).trim()
  const geminiModel = (
    env.GEMINI_MODEL ||
    env.VITE_GEMINI_MODEL ||
    process.env.GEMINI_MODEL ||
    process.env.VITE_GEMINI_MODEL ||
    'gemini-2.5-flash'
  ).trim()

  return {
    base: '/cmp-tios-memos/',
    plugins: [react(), tailwindcss(), geminiApiLocalPlugin(env)],
    define: {
      'import.meta.env.GEMINI_CONFIGURED': JSON.stringify(Boolean(geminiApiKey)),
      'import.meta.env.GEMINI_MODEL': JSON.stringify(geminiModel),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/firebase')) return 'vendor-firebase'
            if (id.includes('node_modules/chart.js') || id.includes('node_modules/react-chartjs-2')) return 'vendor-charts'
            if (id.includes('node_modules/lucide-react')) return 'vendor-icons'
            if (id.includes('node_modules/react')) return 'vendor-react'
          },
        },
      },
    },
  }
})
