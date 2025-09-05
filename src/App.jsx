import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'

function App() {
  return(
    <>
      <h1>Spotify Api Integration</h1>
      <form method="GET" action="http://127.0.0.1:3000/login">
        <button>Get User Data</button>
      </form>
    </>
  );
}

export default App
