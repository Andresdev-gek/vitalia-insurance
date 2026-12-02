import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, toFilingCommand, validateFiling, type FilingDraft } from '../../app/domain/filing';

const validDraft: FilingDraft = {
  documentType: 'CC',
  documentNumber: '52814377',
  serviceCode: 'SRV-0412',
  priority: 'URGENT',
  diagnosisCie10: 'k80.2',
  clinicalJustification: 'Dolor persistente de rodilla, requiere resonancia.',
  contactPhone: '3001234567',
};

describe('Filing validation', () => {
  it('accepts a complete and valid draft', () => {
    // Act
    const errors = validateFiling(validDraft);

    // Assert
    expect(errors).toEqual({});
  });

  it('reports every required field of an empty draft', () => {
    // Act
    const errors = validateFiling(EMPTY_DRAFT);

    // Assert
    expect(Object.keys(errors).sort()).toEqual(
      ['clinicalJustification', 'contactPhone', 'diagnosisCie10', 'documentNumber', 'documentType', 'priority', 'serviceCode'].sort(),
    );
  });

  it.each([
    ['CC', '12345', false],
    ['CC', '123456', true],
    ['CC', '12345678901', false],
    ['TI', '123456789', false],
    ['TI', '10135988421', true],
    ['RC', '1013598842', true],
    ['CE', '1234567', true],
    ['CE', '12345678', false],
    ['PA', 'AB123', true],
    ['PA', 'AB12', false],
    ['PA', 'AB 123', false],
  ] as const)('document %s "%s" is valid: %s', (documentType, documentNumber, valid) => {
    // Arrange
    const draft = { ...validDraft, documentType, documentNumber };

    // Act
    const errors = validateFiling(draft);

    // Assert
    expect(errors.documentNumber === undefined).toBe(valid);
  });

  it.each([
    ['K80.2', true],
    ['k80', true],
    ['K8', false],
    ['K80.22', false],
    ['80.2', false],
  ])('CIE-10 "%s" is valid: %s', (diagnosisCie10, valid) => {
    // Act
    const errors = validateFiling({ ...validDraft, diagnosisCie10 });

    // Assert
    expect(errors.diagnosisCie10 === undefined).toBe(valid);
  });

  it.each([
    [19, false],
    [20, true],
    [2000, true],
    [2001, false],
  ])('a clinical justification of %i characters is valid: %s', (length, valid) => {
    // Act
    const errors = validateFiling({ ...validDraft, clinicalJustification: 'a'.repeat(length) });

    // Assert
    expect(errors.clinicalJustification === undefined).toBe(valid);
  });

  it.each([
    ['3001234567', true],
    ['300123456', false],
    ['30012345678', false],
    ['300-123-4567', false],
  ])('phone "%s" is valid: %s', (contactPhone, valid) => {
    // Act
    const errors = validateFiling({ ...validDraft, contactPhone });

    // Assert
    expect(errors.contactPhone === undefined).toBe(valid);
  });

  it('rejects a service that is not in the catalog', () => {
    // Act
    const errors = validateFiling({ ...validDraft, serviceCode: 'SRV-9999' });

    // Assert
    expect(errors.serviceCode).toBeDefined();
  });
});

describe('Filing command', () => {
  it('trims text and uppercases the CIE-10 code', () => {
    // Arrange
    const draft = { ...validDraft, documentNumber: ' 52814377 ', diagnosisCie10: ' k80.2 ' };

    // Act
    const command = toFilingCommand(draft);

    // Assert
    expect(command.member.documentNumber).toBe('52814377');
    expect(command.diagnosisCie10).toBe('K80.2');
  });
});
