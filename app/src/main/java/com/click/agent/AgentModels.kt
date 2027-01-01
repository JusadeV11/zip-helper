package com.click.agent

data class UiNodeSnapshot(
    val text: String,
    val contentDescription: String,
    val viewId: String,
    val className: String,
    val clickable: Boolean,
    val editable: Boolean,
    val centerX: Int,
    val centerY: Int
)

data class AgentAction(
    val action: String,          // open_app, web_search, open_settings, tap, type, scroll, back, home, wait, done
    val targetText: String? = null,
    val appName: String? = null,
    val query: String? = null,
    val x: Int? = null,
    val y: Int? = null,
    val inputText: String? = null,
    val direction: String? = null,
    val reason: String = ""
)
