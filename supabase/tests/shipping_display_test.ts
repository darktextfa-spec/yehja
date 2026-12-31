// RC launch-blocker — رگرسیون نمایش هزینهٔ ارسال در ProductDetail:
// نبود/null/نامعتبر هرگز «رایگان» نیست؛ رایگان فقط با مقدار صریح ۰ از سرور.
// اجرا: deno test --allow-env supabase/tests/shipping_display_test.ts

import { assertEquals } from 'jsr:@std/assert'
import { describeDefaultShippingCost, validFreeShippingThreshold } from '../../src/lib/storeInfo.ts'

Deno.test('shipping display: missing/undefined config is unknown (never free)', () => {
  const absent: { defaultShippingCost?: number } = {}
  assertEquals(describeDefaultShippingCost(absent.defaultShippingCost), { kind: 'unknown' })
  assertEquals(describeDefaultShippingCost(undefined), { kind: 'unknown' })
})

Deno.test('shipping display: null config is unknown (never free)', () => {
  assertEquals(describeDefaultShippingCost(null), { kind: 'unknown' })
})

Deno.test('shipping display: explicit zero is free', () => {
  assertEquals(describeDefaultShippingCost(0), { kind: 'free' })
})

Deno.test('shipping display: positive config is amount', () => {
  assertEquals(describeDefaultShippingCost(35000), { kind: 'amount', cost: 35000 })
})

Deno.test('shipping display: invalid values are unknown (never free)', () => {
  for (const v of [-1, NaN, Infinity, -Infinity, '0', '35000', {}, [], true]) {
    assertEquals(describeDefaultShippingCost(v), { kind: 'unknown' }, String(v))
  }
})

Deno.test('free-shipping threshold: only explicit positive number is valid', () => {
  assertEquals(validFreeShippingThreshold(undefined), null)
  assertEquals(validFreeShippingThreshold(null), null)
  assertEquals(validFreeShippingThreshold(0), null)
  assertEquals(validFreeShippingThreshold(-500000), null)
  assertEquals(validFreeShippingThreshold(NaN), null)
  assertEquals(validFreeShippingThreshold('500000'), null)
  assertEquals(validFreeShippingThreshold(500000), 500000)
})
