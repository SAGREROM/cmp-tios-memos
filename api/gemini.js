export const config = {
  maxDuration: 60,
}

export default async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim()
  const defaultModel = (process.env.GEMINI_MODEL || process.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash').trim()

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: Boolean(apiKey),
      model: defaultModel,
    })
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: { message: 'Método no permitido' } })
  }

  if (!apiKey) {
    return res.status(500).json({
      error: {
        message: 'GEMINI_API_KEY no está configurada en las variables de entorno del servidor.',
      },
    })
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
    const { contents, systemInstruction, tools, toolConfig, model } = body
    const targetModel = (model || defaultModel).trim()

    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          systemInstruction,
          tools,
          toolConfig,
        }),
      }
    )

    const data = await upstream.json().catch(() => ({}))
    return res.status(upstream.status).json(data)
  } catch (err) {
    return res.status(500).json({
      error: {
        message: err?.message || 'Error interno al comunicarse con Gemini API',
      },
    })
  }
}

