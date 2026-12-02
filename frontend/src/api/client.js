async function request(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (error) {
    error.offline = true;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export function getHealth() {
  return request('/health');
}

export function getTasks() {
  return request('/api/tasks');
}

export function createTask(task) {
  return request('/api/tasks', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(task),
  });
}

export function updateTask(id, changes) {
  return request(`/api/tasks/${id}`, {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify(changes),
  });
}

export function deleteTask(id) {
  return request(`/api/tasks/${id}`, { method: 'DELETE' });
}
