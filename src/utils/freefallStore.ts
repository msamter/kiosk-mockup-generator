import { useSyncExternalStore } from 'react';
import { DEFAULT_FREEFALL_ROTATION, FreefallRotation } from '../types/studio';

type Listener = () => void;

let currentRotation: FreefallRotation = DEFAULT_FREEFALL_ROTATION;
let currentInteracting = false;

const rotationListeners = new Set<Listener>();
const interactingListeners = new Set<Listener>();

function subscribeRotation(listener: Listener): () => void {
  rotationListeners.add(listener);
  return () => {
    rotationListeners.delete(listener);
  };
}

function subscribeInteracting(listener: Listener): () => void {
  interactingListeners.add(listener);
  return () => {
    interactingListeners.delete(listener);
  };
}

function getRotationSnapshot(): FreefallRotation {
  return currentRotation;
}

function getInteractingSnapshot(): boolean {
  return currentInteracting;
}

export function setFreefallRotation(
  next: FreefallRotation | ((prev: FreefallRotation) => FreefallRotation)
): void {
  const resolved = typeof next === 'function' ? next(currentRotation) : next;
  if (
    resolved.x === currentRotation.x &&
    resolved.y === currentRotation.y &&
    resolved.z === currentRotation.z
  ) {
    return;
  }
  currentRotation = resolved;
  rotationListeners.forEach((listener) => listener());
}

export function setFreefallInteracting(active: boolean): void {
  if (active === currentInteracting) return;
  currentInteracting = active;
  interactingListeners.forEach((listener) => listener());
}

export function resetFreefallStore(): void {
  setFreefallInteracting(false);
  setFreefallRotation(DEFAULT_FREEFALL_ROTATION);
}

/**
 * Isolated external store for 60fps Dynamic 3D rotation & interaction state
 * so orbiting or dragging XYZ sliders never re-renders App, StageComposition, or StudioControls.
 */
export function useFreefallRotation(): FreefallRotation {
  return useSyncExternalStore(
    subscribeRotation,
    getRotationSnapshot,
    getRotationSnapshot
  );
}

export function useFreefallInteracting(): boolean {
  return useSyncExternalStore(
    subscribeInteracting,
    getInteractingSnapshot,
    getInteractingSnapshot
  );
}
