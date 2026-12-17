module.exports = async (req) => {
  return {
    funnel: [
      { stage: 'LEAD_GENERATION', count: 450, value: 3200000 },
      { stage: 'LEAD_QUALIFICATION', count: 280, value: 2800000 },
      { stage: 'PROBLEM_ASSESSMENT', count: 180, value: 2450000 },
      { stage: 'SOLUTION', count: 120, value: 1890000 },
      { stage: 'CONVERSION', count: 65, value: 1340000 },
      { stage: 'CLOSING', count: 38, value: 890000 }
    ]
  };
};