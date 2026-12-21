import { BadRequestException } from '@nestjs/common';
import { isSepalSuccess, isValidIranianMobile, paymentCallbackIdentityMatches, safeRial, validateSepalAmount, verifiedAmountMatches } from './store.service';
describe('store payment input validation',()=>{
 it('requires at least 100000 Rial for Sepal',()=>{expect(()=>validateSepalAmount(100_000n)).not.toThrow(); expect(()=>validateSepalAmount(99_999n)).toThrow(BadRequestException);});
 it('requires callback payment and invoice identities to match the pending attempt',()=>{const attempt={paymentNumber:'p-1',invoiceNumber:'i-1',orderInvoice:'i-1'}; expect(paymentCallbackIdentityMatches(attempt,{paymentNumber:'p-1',invoiceNumber:'i-1'})).toBe(true); expect(paymentCallbackIdentityMatches(attempt,{paymentNumber:'other',invoiceNumber:'i-1'})).toBe(false); expect(paymentCallbackIdentityMatches(attempt,{paymentNumber:'p-1',invoiceNumber:'wrong'})).toBe(false);});
 it('accepts only exact verified Rial amounts',()=>{expect(verifiedAmountMatches(120000n,120000)).toBe(true); expect(verifiedAmountMatches(120000n,119999)).toBe(false);});
 it('accepts Sepal status 1 and true only, not string true or truthy alternatives',()=>{expect(isSepalSuccess(1)).toBe(true); expect(isSepalSuccess('1')).toBe(true); expect(isSepalSuccess(true)).toBe(true); for(const v of ['true',0,'0',false,'yes']) expect(isSepalSuccess(v)).toBe(false);});
 it('serializes Rial only when safely representable as a JSON number',()=>{expect(safeRial(9007199254740991n)).toBe(Number.MAX_SAFE_INTEGER); expect(()=>safeRial(9007199254740992n)).toThrow(BadRequestException);});
 it('accepts Iranian mobile formats only',()=>{expect(isValidIranianMobile('09123456789')).toBe(true); expect(isValidIranianMobile('+989123456789')).toBe(true); expect(isValidIranianMobile('123')).toBe(false);});
});
