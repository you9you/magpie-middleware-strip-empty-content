// magpie middleware: drop user messages with empty content (prevents 400 on strict channels)
export function onRequest(body, ctx) {
  const key = body.messages ? "messages" : body.input ? "input" : body.contents ? "contents" : null
  if (!key) return
  const msgs = body[key]
  if (!Array.isArray(msgs)) return
  const out = msgs.filter((m) => !isEmptyUser(m, ctx.protocol))
  if (out.length === msgs.length || out.length === 0) return
  body[key] = out
  return body
}

function isEmptyUser(m, protocol) {
  if (protocol === "responses") {
    if (m.type !== "message" || m.role !== "user") return false
  } else if (m.role !== "user") {
    return false
  }
  const c = protocol === "gemini" ? m.parts : m.content
  if (c === "" || c == null) return true
  if (!Array.isArray(c)) return false
  if (c.length === 0) return true
  return c.every(isEmptyBlock)
}

// Only a text block can be empty. Every other block carries something, and
// dropping the message would lose it: a tool_result holds what a tool gave
// back, and without it its tool_use goes out unanswered — the gateway then
// mends the exchange as an interrupted turn ("The result of this tool call
// is unavailable: the turn was interrupted.") and the model sees no result.
function isEmptyBlock(b) {
  if (b == null || typeof b !== "object") return false
  if (b.type != null && b.type !== "text" && b.type !== "input_text" && b.type !== "output_text") return false
  if (b.image_url || b.inlineData || b.inline_data || b.functionCall || b.function_call || b.functionResponse || b.function_response || b.source || b.file || b.audio || b.video) return false
  return String(b.text ?? "").trim() === ""
}