package com.click.agent

import android.app.Application

class ClickApp : Application() {
    override fun onCreate() {
        super.onCreate()
        CrashLogManager.installCrashHandler(this)
        CrashLogManager.log(this, "Click started.")
    }
}
