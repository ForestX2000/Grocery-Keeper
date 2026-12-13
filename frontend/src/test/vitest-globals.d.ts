/// <reference types="vitest/globals" />

declare const vi: {
  fn: <T extends (...args: any[]) => any>(implementation?: T) => Mock<T>;
  mock: <T>(fn: T) => Mock<T>;
  mockImplementation: <T>(fn: T) => Mock<T>;
  mockResolvedValue: <T>(value: T) => Mock<() => Promise<T>>;
  mockRejectedValue: <T>(value: T) => Mock<() => Promise<T>>;
  mockReturnValue: <T>(value: T) => Mock<() => T>;
  spyOn: <T extends object, K extends keyof T>(object: T, method: K) => Mock<T[K]>;
  clearAllMocks: () => void;
  resetAllMocks: () => void;
  restoreAllMocks: () => void;
};

interface Mock<T> {
  (...args: any[]): any;
  mockImplementation: (fn: (...args: any[]) => any) => Mock<T>;
  mockResolvedValue: (value: any) => Mock<T>;
  mockRejectedValue: (value: any) => Mock<T>;
  mockReturnValue: (value: any) => Mock<T>;
  mockImplementationOnce: (fn: (...args: any[]) => any) => Mock<T>;
  mockResolvedValueOnce: (value: any) => Mock<T>;
  mockRejectedValueOnce: (value: any) => Mock<T>;
  mockReturnValueOnce: (value: any) => Mock<T>;
}