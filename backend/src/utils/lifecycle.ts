// Shared drain flag. Lives in utils so app.ts and server.ts don't import each other.
let draining = false;

export const isDraining = (): boolean => draining;
export const setDraining = (value: boolean): void => {
    draining = value;
};