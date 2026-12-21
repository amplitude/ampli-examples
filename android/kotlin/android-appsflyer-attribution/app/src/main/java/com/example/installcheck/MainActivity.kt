package com.example.installcheck

import android.app.Activity
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.FrameLayout

class MainActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val app = application as InstallApp
        app.onLaunch(this)
        val button = Button(this).apply {
            text = if (app.started) "Start requested" else "Check install"
            isEnabled = !app.started
            setOnClickListener {
                text = app.checkInstall()
                isEnabled = !app.started
            }
        }
        setContentView(FrameLayout(this).apply {
            addView(button, FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.CENTER))
        })
    }
}
