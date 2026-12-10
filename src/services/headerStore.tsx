// src/services/headerStore.ts
import React from 'react';

type Listener = (component: React.ReactNode | null) => void;

let currentWidget: React.ReactNode | null = null;
const listeners = new Set<Listener>();

export const headerStore = {
  setWidgetKanan(component: React.ReactNode | null) {
    currentWidget = component;
    listeners.forEach(listener => listener(currentWidget));
  },
  getWidgetKanan() {
    return currentWidget;
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }
};