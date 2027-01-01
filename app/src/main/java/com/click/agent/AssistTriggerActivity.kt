package com.click.agent

import android.app.Activity
import android.os.Bundle
import android.widget.Toast

/**
 * Transparent entry point launched when the user triggers Click
 * as the system Default Voice Assistant (ACTION_ASSIST).
 */
class AssistTriggerActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val service = ScreenAgentService.instance
        if (service != null) {
            service.startVoiceListening()
        } else {
            Toast.makeText(
                this,
                "Enable Click Accessibility Service in Click setup first",
                Toast.LENGTH_SHORT
            ).show()
        }
        finish()
    }
}
