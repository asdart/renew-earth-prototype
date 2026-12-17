// The RenewEarth bundle reads React and ReactDOM from window when it loads.
// Hand it this app's copies so hooks and portals share one React instance.
import * as React from "react";
import * as ReactDOM from "react-dom";

const g = globalThis as unknown as Record<string, unknown>;
g.React = React;
g.ReactDOM = ReactDOM;
