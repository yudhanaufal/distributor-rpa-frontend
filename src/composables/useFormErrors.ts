import { ref } from 'vue'

export type FormErrors = Record<string, string>

export function useFormErrors() {
  const errors = ref<FormErrors>({})

  function reset(): void {
    errors.value = {}
  }

  function set(field: string, message: string): void {
    errors.value[field] = message
  }

  function clearField(field: string): void {
    delete errors.value[field]
  }

  function hasErrors(): boolean {
    return Object.keys(errors.value).length > 0
  }

  function firstError(): string | null {
    return Object.values(errors.value)[0] ?? null
  }

  return { errors, reset, set, clearField, hasErrors, firstError }
}
