import { Router } from 'express';
import {
  createIncidentFromReport,
  listAlerts,
  markAllRead,
  updateAlert,
} from '../controllers/alertController.js';
import {
  deleteDeployment,
  getComparison,
  listDeployments,
  markDeployment,
} from '../controllers/deploymentController.js';
import {
  addIncidentUpdate,
  getReport,
  listIncidents,
  resolveIncident,
} from '../controllers/incidentController.js';
import {
  endMaintenance,
  listMaintenance,
  planMaintenance,
} from '../controllers/maintenanceController.js';
import {
  createMonitor,
  deleteMonitor,
  getCertificate,
  getChecks,
  getCost,
  getForecast,
  getMonitor,
  getStats,
  listMonitors,
  updateMonitor,
} from '../controllers/monitorController.js';
import { acceptSchema, getSchema } from '../controllers/schemaController.js';
import { loadOwned } from '../middleware/loadOwned.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { Alert } from '../models/Alert.js';
import { Incident } from '../models/Incident.js';
import { Monitor } from '../models/Monitor.js';

// Everything here needs a login. loadOwned also checks who owns the document.
const ownMonitor = [requireAuth, loadOwned(Monitor, 'Monitor')];
const ownIncident = [requireAuth, loadOwned(Incident, 'Incident')];
const ownAlert = [requireAuth, loadOwned(Alert, 'Alert')];

export const ownerRoutes = Router();

ownerRoutes.get('/monitors', requireAuth, listMonitors);
ownerRoutes.post('/monitors', requireAuth, createMonitor);
ownerRoutes.get('/monitors/:id', ownMonitor, getMonitor);
ownerRoutes.patch('/monitors/:id', ownMonitor, updateMonitor);
ownerRoutes.delete('/monitors/:id', ownMonitor, deleteMonitor);
ownerRoutes.get('/monitors/:id/checks', ownMonitor, getChecks);
ownerRoutes.get('/monitors/:id/stats', ownMonitor, getStats);
ownerRoutes.get('/monitors/:id/forecast', ownMonitor, getForecast);
ownerRoutes.get('/monitors/:id/certificate', ownMonitor, getCertificate);
ownerRoutes.get('/monitors/:id/cost', ownMonitor, getCost);

ownerRoutes.get('/monitors/:id/schema', ownMonitor, getSchema);
ownerRoutes.post('/monitors/:id/schema/accept', ownMonitor, acceptSchema);

ownerRoutes.get('/monitors/:id/deployments', ownMonitor, listDeployments);
ownerRoutes.post('/monitors/:id/deployments', ownMonitor, markDeployment);
ownerRoutes.delete('/monitors/:id/deployments/:deploymentId', ownMonitor, deleteDeployment);
ownerRoutes.get('/monitors/:id/deployments/:deploymentId/comparison', ownMonitor, getComparison);

ownerRoutes.get('/monitors/:id/maintenance', ownMonitor, listMaintenance);
ownerRoutes.post('/monitors/:id/maintenance', ownMonitor, planMaintenance);
ownerRoutes.delete('/monitors/:id/maintenance/:windowId', ownMonitor, endMaintenance);

ownerRoutes.get('/incidents', requireAuth, listIncidents);
ownerRoutes.patch('/incidents/:id', ownIncident, resolveIncident);
ownerRoutes.get('/incidents/:id/report', ownIncident, getReport);
ownerRoutes.post('/incidents/:id/updates', ownIncident, addIncidentUpdate);

ownerRoutes.get('/alerts', requireAuth, listAlerts);
ownerRoutes.post('/alerts/read-all', requireAuth, markAllRead);
ownerRoutes.patch('/alerts/:id', ownAlert, updateAlert);
ownerRoutes.post('/alerts/:id/incident', ownAlert, createIncidentFromReport);
