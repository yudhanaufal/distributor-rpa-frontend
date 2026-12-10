import type { App } from 'vue'
import { canDirective } from './can'

export function registerDirectives(app: App): void {
  app.directive('can', canDirective)
}
