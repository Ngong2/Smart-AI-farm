export const cropParts = {
  leaf: 'Leaf',
  stem: 'Stem',
  fruit: 'Fruit or pod',
  flower: 'Flower',
  root: 'Root, bulb, or tuber',
  grain: 'Grain or seed',
  whole_plant: 'Whole plant',
};

export const cropIssueTypes = {
  disease: 'Possible disease',
  pest: 'Possible pest damage',
  nutrient_stress: 'Possible nutrient stress',
  water_stress: 'Possible water stress',
  physical_damage: 'Possible physical damage',
  healthy: 'No visible issue',
  inconclusive: 'Inconclusive',
};

export default function cropFinding(report) {
  const disease = report.detectedDisease?.trim();
  const name = disease?.toLowerCase();
  if (name === 'healthy') return { label: report.issueType === 'healthy' ? cropIssueTypes.healthy : 'Healthy', status: 'healthy' };
  if (!name || name === 'unknown' || name === 'analysis unavailable') {
    return { label: 'Inconclusive', status: 'inconclusive' };
  }
  return { label: disease, status: 'issue' };
}
