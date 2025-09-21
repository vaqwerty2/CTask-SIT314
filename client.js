// client.js (tidied for evidence)
const axios = require('axios').default;
const base = 'http://localhost:3000';

async function run() {
  try {
    console.log('--- Creating readings');
    const r1 = await axios.post(`${base}/readings`, {
      sensorId: 'A101',
      name: 'Greenhouse-1',
      location: { lat: -37.84674, lon: 145.115113 },
      temperature: 20.5
    });
    const r2 = await axios.post(`${base}/readings`, {
      sensorId: 'A102',
      name: 'Greenhouse-2',
      location: { lat: -37.85, lon: 145.12 },
      temperature: 18.2
    });
    console.log('Created IDs:', r1.data._id, r2.data._id);

    console.log('\n--- Read all');
    const all = await axios.get(`${base}/readings`);
    console.log('All readings:\n', JSON.stringify(all.data, null, 2));

    console.log('\n--- Latest');
    const latest = await axios.get(`${base}/readings/latest`);
    console.log('Latest reading:\n', JSON.stringify(latest.data, null, 2));

    console.log('\n--- Update (PATCH) second reading');
    const patched = await axios.patch(`${base}/readings/${r2.data._id}`, { temperature: 22.7 });
    console.log('Updated second reading:\n', JSON.stringify(patched.data, null, 2));

    console.log('\n--- Weather lookup');
    const w = await axios.get(`${base}/weather`, { params: { location: 'Melbourne, AU' }});
    console.log('Weather data:\n', JSON.stringify(w.data, null, 2));

    console.log('\n--- Delete first reading');
    const del = await axios.delete(`${base}/readings/${r1.data._id}`);
    console.log('Delete response:', del.data);

    console.log('\n--- Done');
  } catch (e) {
    console.error('Error:', e.response?.data || e.message);
  }
}

run();
