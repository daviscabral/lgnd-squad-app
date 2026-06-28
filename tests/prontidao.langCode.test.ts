import test from 'node:test';
import assert from 'node:assert/strict';

import { toBackendLangCode } from '../src/utils/langCode';

// Arrange shared inputs (no setup needed — pure function)

test('toBackendLangCode maps en-US to en_US', () => {
  // Act
  const result = toBackendLangCode('en-US');

  // Assert
  assert.equal(result, 'en_US');
});

test('toBackendLangCode maps en to en_US', () => {
  // Act
  const result = toBackendLangCode('en');

  // Assert
  assert.equal(result, 'en_US');
});

test('toBackendLangCode maps es-ES to es_ES', () => {
  // Act
  const result = toBackendLangCode('es-ES');

  // Assert
  assert.equal(result, 'es_ES');
});

test('toBackendLangCode maps es to es_ES', () => {
  // Act
  const result = toBackendLangCode('es');

  // Assert
  assert.equal(result, 'es_ES');
});

test('toBackendLangCode maps pt-BR to pt_BR', () => {
  // Act
  const result = toBackendLangCode('pt-BR');

  // Assert
  assert.equal(result, 'pt_BR');
});

test('toBackendLangCode falls back to pt_BR for unknown locale', () => {
  // Act
  const result = toBackendLangCode('fr-FR');

  // Assert
  assert.equal(result, 'pt_BR');
});

test('toBackendLangCode falls back to pt_BR for empty string', () => {
  // Act
  const result = toBackendLangCode('');

  // Assert
  assert.equal(result, 'pt_BR');
});
