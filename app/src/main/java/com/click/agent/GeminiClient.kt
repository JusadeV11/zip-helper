package com.click.agent

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

class GeminiClient(
    private val apiKey: String,
    private val modelName: String = DEFAULT_MODEL
) {
    companion object {
        const val DEFAULT_MODEL = "gemini-helium"
        const val FALLBACK_MODEL = "gemini-3.5-flash-lite"
    }

    suspend fun decideNextAction(
        goal: String,
        uiNodes: List<UiNodeSnapshot>,
        history: List<String>
    ): AgentAction = withContext(Dispatchers.IO) {
        val uiSummary = buildString {
            uiNodes.take(45).forEachIndexed { idx, node ->
                append("[$idx] ")
                if (node.text.isNotBlank()) append("t='${node.text}' ")
                if (node.contentDescription.isNotBlank()) append("d='${node.contentDescription}' ")
                if (node.viewId.isNotBlank()) append("id='${node.viewId}' ")
                append("c=${node.clickable} e=${node.editable} (${node.centerX},${node.centerY})\n")
            }
        }

        val prompt = """
            You are Click, an autonomous Android voice & screen agent operating the phone like a human.
            USER GOAL: $goal
            RECENT STEPS: ${history.takeLast(6).joinToString(" -> ")}
            CURRENT SCREEN UI:
            $uiSummary

            Prefer fast direct actions when appropriate:
            - "open_app" with "appName" (e.g. "YouTube", "Chrome", "WhatsApp", "Settings")
            - "web_search" with "query" to search the web directly
            - "open_settings" with "targetText" (e.g. "wifi", "bluetooth", "display", "sound", "settings")
            Otherwise use UI actions: "tap", "type", "scroll", "back", "home", "wait", or "done".

            Return ONLY one JSON object:
            {
              "action": "open_app" | "web_search" | "open_settings" | "tap" | "type" | "scroll" | "back" | "home" | "wait" | "done",
              "targetText": "optional label or setting name",
              "appName": "optional app name",
              "query": "optional web search query",
              "x": 0,
              "y": 0,
              "inputText": "text to type",
              "direction": "up" or "down",
              "reason": "short 3-6 word spoken status for the user and pill"
            }
        """.trimIndent()

        val responseJson = callGemini(modelName, prompt)
            ?: callGemini(FALLBACK_MODEL, prompt)
            ?: return@withContext AgentAction(action = "done", reason = "API request failed")

        parseAction(responseJson)
    }

    private fun callGemini(model: String, prompt: String): String? {
        val endpoint = "https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=$apiKey"
        val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 8000
            readTimeout = 12000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            setRequestProperty("Connection", "keep-alive")
        }

        val body = JSONObject().apply {
            put("contents", JSONArray().put(
                JSONObject().put("parts", JSONArray().put(
                    JSONObject().put("text", prompt)
                ))
            ))
            put("generationConfig", JSONObject().apply {
                put("temperature", 0.1)
                put("maxOutputTokens", 160)
                put("responseMimeType", "application/json")
            })
        }

        return try {
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val raw = BufferedReader(InputStreamReader(stream)).use { it.readText() }
            if (code !in 200..299) return null
            JSONObject(raw)
                .getJSONArray("candidates")
                .getJSONObject(0)
                .getJSONObject("content")
                .getJSONArray("parts")
                .getJSONObject(0)
                .getString("text")
        } catch (_: Exception) {
            null
        } finally {
            conn.disconnect()
        }
    }

    private fun parseAction(jsonText: String): AgentAction {
        return try {
            val cleaned = jsonText.trim()
                .removePrefix("```json")
                .removePrefix("```")
                .removeSuffix("```")
                .trim()
            val obj = JSONObject(cleaned)
            AgentAction(
                action = obj.optString("action", "wait").lowercase(),
                targetText = obj.optString("targetText").takeIf { it.isNotBlank() },
                appName = obj.optString("appName").takeIf { it.isNotBlank() },
                query = obj.optString("query").takeIf { it.isNotBlank() },
                x = if (obj.has("x") && !obj.isNull("x")) obj.optInt("x") else null,
                y = if (obj.has("y") && !obj.isNull("y")) obj.optInt("y") else null,
                inputText = obj.optString("inputText").takeIf { it.isNotBlank() },
                direction = obj.optString("direction").takeIf { it.isNotBlank() },
                reason = obj.optString("reason", "Working...")
            )
        } catch (_: Exception) {
            AgentAction(action = "done", reason = "Could not parse step")
        }
    }
}
