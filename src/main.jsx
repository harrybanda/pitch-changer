/**
 * Pitch Changer - Application Entry Point
 * 
 * Initializes the React application and mounts it to the DOM.
 * Uses React 18's createRoot API for concurrent rendering.
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Mount the application to the root element
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
