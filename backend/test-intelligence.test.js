import test from 'node:test';
import assert from 'node:assert/strict';
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/urbansignal-test';
process.env.JWT_SECRET ||= 'test-secret-that-is-at-least-thirty-two-characters-long';
const { classifyIncident, similarityScore } = await import('./src/services/classifier.js');
test('classification recommends a relevant category and high severity for a major fire', async () => {
  const result = await classifyIncident({ title:'Major fire with people trapped', description:'Smoke and fire reported in a building', category:'Other', severity:'low' });
  assert.equal(result.suggestedCategory, 'Fire & Emergency');
  assert.equal(result.suggestedSeverity, 'critical');
  assert.ok(result.confidence >= 50 && result.confidence <= 100);
});
test('classification keeps an explicit safety disclaimer', async () => {
  const result = await classifyIncident({ title:'Road damage reported', description:'A damaged road is disrupting traffic near the market', category:'Other', severity:'moderate' });
  assert.match(result.disclaimer, /human moderator/i);
});
test('similarity score detects overlapping incident descriptions', () => {
  const a={title:'Heavy waterlogging near FC Road',description:'Road flooded after heavy rainfall in Pune'};
  const b={title:'Waterlogging reported on FC Road',description:'Heavy rainfall caused flooded road in Pune'};
  assert.ok(similarityScore(a,b) >= 25);
});
