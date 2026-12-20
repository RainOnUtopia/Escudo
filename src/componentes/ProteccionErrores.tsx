import { Component, type ReactNode } from 'react';

/**
 * Si algo falla al pintar una pantalla, en vez de dejarla en blanco se muestra
 * un mensaje sencillo con un botón para volver a empezar.
 */
export class ProteccionErrores extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <main className="pantalla">
        <h1>Algo no ha ido bien</h1>
        <p className="subtitulo">
          No es culpa tuya. Vuelve a empezar y, si el mensaje te preocupa, no pulses ningún enlace mientras tanto.
        </p>
        <button className="boton boton-principal" onClick={() => window.location.assign('/')}>
          Volver a empezar
        </button>
        <p className="nota">Si tienes dudas sobre un mensaje, llama gratis al 017.</p>
      </main>
    );
  }
}
