export class Dispose {
  private readonly _callbacks: (() => void)[] = [];
  private _disposed = false;

  public _add(callback: () => void): void {
    if (this._disposed) {
      callback();
      return;
    }

    this._callbacks.push(callback);
  }

  _disposeSuper(): void {
    if (this._disposed) return;

    this._disposed = true;

    for (const callback of this._callbacks) {
      callback();
    }
  }
  // @ts-ignore
  [Symbol.dispose]() {
    this._dispose()
  }

  public _isDisposed(): boolean {
    return this._disposed;
  }
  public _dispose() {
    return this._disposeSuper();
  }
}