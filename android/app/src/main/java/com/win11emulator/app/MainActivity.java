package com.win11emulator.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeviceHubPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
