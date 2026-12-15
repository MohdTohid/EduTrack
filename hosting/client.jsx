import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import 'leaflet/dist/leaflet.css'
import '../app/globals.css'
import Campus from '../components/Campus'
createRoot(document.getElementById('app')).render(<Campus />)
