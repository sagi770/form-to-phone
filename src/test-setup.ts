import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => cleanup())

// jsdom has no canvas: getContext() returns null there, and prints "Not implemented" each time the signature pad
// mounts. The pad already copes with a missing context, so the same null is returned without the alarming lines.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = () => null
}
