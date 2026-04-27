import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import net from 'node:net';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_KEY;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !serviceKey || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_KEY in .env');
}

const adminClient = createClient(supabaseUrl, serviceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
const timestamp = Date.now();

const testUsers = {
  master_admin: {
    email: `rls-master-admin-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Master Admin',
    roles: ['master_admin', 'admin'],
  },
  admin: {
    email: `rls-admin-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Admin',
    roles: ['admin'],
  },
  director: {
    email: `rls-director-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Director',
    roles: ['director'],
  },
  teacher: {
    email: `rls-teacher-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Teacher',
    roles: ['teacher'],
  },
  lab_tech: {
    email: `rls-lab-tech-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Lab Tech',
    roles: ['lab_tech'],
  },
  student: {
    email: `rls-student-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Student',
    roles: ['student'],
  },
  teacher_lab_tech: {
    email: `rls-teacher-tech-${timestamp}@example.com`,
    password: 'TestPass123!',
    fullName: 'RLS Teacher Lab Tech',
    roles: ['teacher', 'lab_tech'],
  },
};

const userIds = {};
const fixture = {
  locationId: null,
  moveTargetLocationId: null,
  incompatibleMoveTargetLocationId: null,
  inventoryId: null,
  incompatibleInventoryId: null,
  lotId: null,
  incompatibleLotId: null,
  materialContainerId: null,
  incompatibleMaterialContainerId: null,
  wasteContainerId: null,
  wasteDisposalRecordId: null,
  moduleId: null,
  trainingModuleId: null,
  checklistId: null,
  onboardingItemId: null,
  controlledDocumentId: null,
  sessionId: null,
  sealedStudentIncidentId: null,
  auditLogId: null,
  healthSnapshotId: null,
  healthRunId: null,
  syntheticRunId: null,
  integrityRunId: null,
  integrityCheckName: null,
  systemErrorId: null,
  wasteLogIds: [],
  modulePlanIds: [],
  incidentIds: [],
  receivingShipmentIds: [],
};

let dbAvailable = true;
let dbUnavailableReason = '';
const supabaseEndpoint = new URL(supabaseUrl);

const unique = (values) => Array.from(new Set(values.filter(Boolean)));

const dbIt = (name, fn) => {
  it(name, async () => {
    if (!dbAvailable) return;
    await fn();
  });
};

const isPortReachable = (host, port, timeoutMs = 1000) => new Promise((resolve) => {
  const socket = new net.Socket();
  let settled = false;

  const finish = (value) => {
    if (settled) return;
    settled = true;
    socket.destroy();
    resolve(value);
  };

  socket.setTimeout(timeoutMs);
  socket.once('connect', () => finish(true));
  socket.once('timeout', () => finish(false));
  socket.once('error', () => finish(false));
  socket.connect(port, host);
});

async function listAuthUsers() {
  const { data, error } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (error) throw error;
  return data?.users || [];
}

async function ensureUser(config, assignedBy = null) {
  const existingUsers = await listAuthUsers();
  const existing = existingUsers.find((user) => user.email === config.email);
  let userId = existing?.id || null;

  if (!userId) {
    const { data, error } = await adminClient.auth.admin.createUser({
      email: config.email,
      password: config.password,
      email_confirm: true,
      user_metadata: {
        full_name: config.fullName,
        display_name: config.fullName,
      },
      app_metadata: {
        roles: config.roles,
        role: config.roles[0],
      },
    });

    if (error) throw error;
    userId = data.user?.id || null;
  } else {
    const { error } = await adminClient.auth.admin.updateUserById(userId, {
      password: config.password,
      email_confirm: true,
      user_metadata: {
        full_name: config.fullName,
        display_name: config.fullName,
      },
      app_metadata: {
        roles: config.roles,
        role: config.roles[0],
      },
    });

    if (error) throw error;
  }

  if (!userId) {
    throw new Error(`Unable to resolve auth user for ${config.email}`);
  }

  const legacyRole = config.roles.includes('master_admin') ? 'master_admin' : config.roles[0];

  const { error: profileError } = await adminClient.from('profiles').upsert({
    id: userId,
    email: config.email,
    full_name: config.fullName,
    display_name: config.fullName,
    role: legacyRole,
    account_status: 'active',
    must_change_password: false,
    created_by: assignedBy,
  });

  if (profileError) throw profileError;

  const { error: deleteRolesError } = await adminClient.from('user_roles').delete().eq('user_id', userId);
  if (deleteRolesError) throw deleteRolesError;

  const rows = config.roles.map((role) => ({
    user_id: userId,
    role,
    assigned_by: assignedBy,
  }));

  const { error: rolesError } = await adminClient.from('user_roles').insert(rows);
  if (rolesError) throw rolesError;

  userIds[config.email] = userId;
  return userId;
}

async function getClientFor(userKey) {
  const config = testUsers[userKey];
  const authClient = createClient(supabaseUrl, anonKey);
  const { data, error } = await authClient.auth.signInWithPassword({
    email: config.email,
    password: config.password,
  });

  if (error) throw error;

  return createClient(supabaseUrl, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
    },
  });
}

beforeAll(async () => {
  try {
    const port = Number(supabaseEndpoint.port || (supabaseEndpoint.protocol === 'https:' ? 443 : 80));
    const reachable = await isPortReachable(supabaseEndpoint.hostname, port);
    if (!reachable) {
      dbAvailable = false;
      dbUnavailableReason = `Supabase is not reachable at ${supabaseEndpoint.hostname}:${port}`;
      console.warn(`Skipping RLS verification: ${dbUnavailableReason}`);
      return;
    }

    const masterAdminId = await ensureUser(testUsers.master_admin);
    await ensureUser(testUsers.admin, masterAdminId);
    await ensureUser(testUsers.director, masterAdminId);
    await ensureUser(testUsers.teacher, masterAdminId);
    await ensureUser(testUsers.lab_tech, masterAdminId);
    await ensureUser(testUsers.student, masterAdminId);
    await ensureUser(testUsers.teacher_lab_tech, masterAdminId);

    fixture.locationId = (
      await adminClient.from('locations').insert({
        name: `RLS Fixture Location ${timestamp}`,
        room: 'RLS',
        cabinet: 'A',
        storage_type: 'cabinet',
      }).select('id').single()
    ).data?.id || null;

    fixture.moveTargetLocationId = (
      await adminClient.from('locations').insert({
        name: `RLS Fixture Move Target ${timestamp}`,
        room: 'RLS',
        cabinet: 'B',
        storage_type: 'cabinet',
      }).select('id').single()
    ).data?.id || null;

    fixture.incompatibleMoveTargetLocationId = (
      await adminClient.from('locations').insert({
        name: `RLS Fixture Incompatible Move Target ${timestamp}`,
        room: 'RLS',
        cabinet: 'C',
        storage_type: 'cabinet',
      }).select('id').single()
    ).data?.id || null;

    fixture.inventoryId = (
      await adminClient.from('inventory').insert({
        name: `RLS Fixture Chemical ${timestamp}`,
        category: 'reagent',
        hazard_groups: ['flammable'],
        unit: 'L',
        quantity: 12,
        notes: 'fixture',
      }).select('id').single()
    ).data?.id || null;

    const sdsResult = await adminClient.from('sds_docs').insert({
      item_id: fixture.inventoryId,
      url: `https://example.com/rls-fixture-${timestamp}.pdf`,
      revision_date: new Date().toISOString().slice(0, 10),
      version: 'fixture',
      language: 'en',
      uploader_user_id: userIds[testUsers.lab_tech.email],
      review_due_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      is_current: true,
    }).select('id').single();

    if (sdsResult.error) throw sdsResult.error;

    fixture.incompatibleInventoryId = (
      await adminClient.from('inventory').insert({
        name: `RLS Fixture Oxidizer ${timestamp}`,
        category: 'reagent',
        hazard_groups: ['oxidizer'],
        unit: 'L',
        quantity: 1,
        notes: 'fixture incompatibility peer',
      }).select('id').single()
    ).data?.id || null;

    const incompatibleSdsResult = await adminClient.from('sds_docs').insert({
      item_id: fixture.incompatibleInventoryId,
      url: `https://example.com/rls-fixture-oxidizer-${timestamp}.pdf`,
      revision_date: new Date().toISOString().slice(0, 10),
      version: 'fixture',
      language: 'en',
      uploader_user_id: userIds[testUsers.lab_tech.email],
      review_due_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      is_current: true,
    }).select('id').single();

    if (incompatibleSdsResult.error) throw incompatibleSdsResult.error;

    fixture.lotId = (
      await adminClient.from('lots').insert({
        item_id: fixture.inventoryId,
        location_id: fixture.locationId,
        lot_number: `RLS-LOT-${timestamp}`,
        quantity: 12,
        unit: 'L',
        status: 'active',
      }).select('id').single()
    ).data?.id || null;

    const materialContainerResult = await adminClient.rpc('ensure_material_container_for_lot', {
      target_lot_id: fixture.lotId,
    });

    if (materialContainerResult.error) throw materialContainerResult.error;
    fixture.materialContainerId = materialContainerResult.data;

    fixture.incompatibleLotId = (
      await adminClient.from('lots').insert({
        item_id: fixture.incompatibleInventoryId,
        location_id: fixture.incompatibleMoveTargetLocationId,
        lot_number: `RLS-LOT-OX-${timestamp}`,
        quantity: 1,
        unit: 'L',
        status: 'active',
      }).select('id').single()
    ).data?.id || null;

    const incompatibleMaterialContainerResult = await adminClient.rpc('ensure_material_container_for_lot', {
      target_lot_id: fixture.incompatibleLotId,
    });

    if (incompatibleMaterialContainerResult.error) throw incompatibleMaterialContainerResult.error;
    fixture.incompatibleMaterialContainerId = incompatibleMaterialContainerResult.data;

    const wasteStreamResult = await adminClient
      .from('waste_streams')
      .select('id, name, hazard_classification')
      .eq('active', true)
      .limit(1)
      .single();

    if (wasteStreamResult.error) throw wasteStreamResult.error;

    fixture.wasteContainerId = (
      await adminClient.from('waste_containers').insert({
        label: `RLS Waste Container ${timestamp}`,
        container_type: 'drum',
        waste_stream_id: wasteStreamResult.data.id,
        waste_stream: wasteStreamResult.data.name,
        hazard_classification: wasteStreamResult.data.hazard_classification,
        status: 'open',
        location_id: fixture.locationId,
        approved_location_id: fixture.locationId,
        responsible_user_id: userIds[testUsers.lab_tech.email],
        responsible_name: testUsers.lab_tech.fullName,
        responsible_department: 'Science Department',
        accumulation_start: new Date().toISOString(),
        capacity: 5000,
      }).select('id').single()
    ).data?.id || null;

    fixture.moduleId = (
      await adminClient.from('modules').insert({
        name: `RLS Fixture Module ${timestamp}`,
        description: 'Fixture module for RLS tests',
        grade_level: '10',
      }).select('id').single()
    ).data?.id || null;

    fixture.controlledDocumentId = (
      await adminClient.from('controlled_documents').insert({
        document_type: 'sop',
        title: `RLS Fixture SOP ${timestamp}`,
        module_id: fixture.moduleId,
        version: '1.0',
        status: 'approved',
        effective_at: new Date().toISOString(),
        owner_user_id: masterAdminId,
        owner_name: 'RLS Master Admin',
        created_by: masterAdminId,
        approved_by: masterAdminId,
      }).select('id').single()
    ).data?.id || null;

    fixture.sessionId = (
      await adminClient.from('lab_sessions').insert({
        session_code: `RLS-SES-${timestamp}`,
        module_id: fixture.moduleId,
        controlled_document_id: fixture.controlledDocumentId,
        location_id: fixture.locationId,
        assigned_teacher_user_id: userIds[testUsers.teacher.email],
        assigned_teacher_name: testUsers.teacher.fullName,
        curriculum_objective: 'Fixture practical objective',
        planned_for: new Date().toISOString(),
        status: 'planned',
        created_by: masterAdminId,
      }).select('id').single()
    ).data?.id || null;

    const receivingShipment = await adminClient.from('receiving_shipments').insert({
      shipment_reference: `RLS-RCV-${timestamp}`,
      received_at: new Date().toISOString(),
      received_by: userIds[testUsers.lab_tech.email],
      received_by_name: testUsers.lab_tech.fullName,
      responsible_department: 'Science Department',
      status: 'draft',
    }).select('id').single();

    if (receivingShipment.error) throw receivingShipment.error;
    fixture.receivingShipmentIds.push(receivingShipment.data.id);

    const receivingLine = await adminClient.from('receiving_shipment_lines').insert({
      shipment_id: receivingShipment.data.id,
      item_id: fixture.inventoryId,
      item_name_snapshot: `RLS Fixture Chemical ${timestamp}`,
      item_category_snapshot: 'reagent',
      line_kind: 'chemical',
      received_count: 1,
      quantity_per_unit: 1,
      unit: 'L',
      acceptance_status: 'accepted',
      label_state: 'verified',
      target_location_id: fixture.locationId,
      responsible_department: 'Science Department',
      position: 1,
      status: 'draft',
    }).select('id').single();

    if (receivingLine.error) throw receivingLine.error;

    const receivingUnit = await adminClient.from('receiving_line_units').insert({
      line_id: receivingLine.data.id,
      sequence: 1,
      proposed_internal_id: `RLS-RCV-${timestamp}-001`,
      label_state: 'verified',
      condition_state: 'new',
      target_location_id: fixture.locationId,
      status: 'draft',
    }).select('id').single();

    if (receivingUnit.error) throw receivingUnit.error;

    fixture.trainingModuleId = (
      await adminClient.from('training_modules').insert({
        slug: `rls-fixture-${timestamp}`,
        title_key: 'training.fixture.title',
        summary_key: 'training.fixture.summary',
        content_key: 'training.fixture.content',
        risk_level: 'low',
        active: true,
      }).select('id').single()
    ).data?.id || null;

    fixture.checklistId = (
      await adminClient.from('onboarding_checklists').insert({
        role: `rls_fixture_${timestamp}`,
        title_key: 'onboarding.checklists.fixture.title',
        active: true,
      }).select('id').single()
    ).data?.id || null;

    fixture.onboardingItemId = (
      await adminClient.from('onboarding_items').insert({
        checklist_id: fixture.checklistId,
        item_key: `fixture_item_${timestamp}`,
        description_key: 'onboarding.items.fixture.description',
        order_index: 0,
        required: true,
      }).select('id').single()
    ).data?.id || null;

    const initialWaste = await adminClient.from('waste_logs').insert({
      lot_id: fixture.lotId,
      item_name: `RLS Fixture Chemical ${timestamp}`,
      description: 'fixture waste row',
      quantity: 1,
      unit: 'L',
      handler_user_id: userIds[testUsers.lab_tech.email],
    }).select('id').single();

    if (initialWaste.error) throw initialWaste.error;
    fixture.wasteLogIds.push(initialWaste.data.id);

    const initialIncident = await adminClient.from('incidents').insert({
      incident_type: 'spill',
      severity: 'medium',
      status: 'open',
      location_id: fixture.locationId,
      reported_by: userIds[testUsers.student.email],
      summary: 'RLS fixture incident',
    }).select('id').single();

    if (initialIncident.error) throw initialIncident.error;
    fixture.incidentIds.push(initialIncident.data.id);

    const sealedStudentIncident = await adminClient.from('incidents').insert({
      incident_type: 'injury',
      case_type: 'student_incident',
      severity: 'high',
      status: 'open',
      location_id: fixture.locationId,
      lab_session_id: fixture.sessionId,
      reported_by: userIds[testUsers.student.email],
      summary: 'RLS sealed student incident',
      restricted_access: true,
    }).select('id').single();

    if (sealedStudentIncident.error) throw sealedStudentIncident.error;
    fixture.sealedStudentIncidentId = sealedStudentIncident.data.id;
    fixture.incidentIds.push(sealedStudentIncident.data.id);

    const sealedStudentDetail = await adminClient.from('student_incidents').upsert({
      incident_id: fixture.sealedStudentIncidentId,
      student_name: 'Fixture Student',
      student_count: 1,
      legal_sensitivity: 'sealed',
    }, { onConflict: 'incident_id' });

    if (sealedStudentDetail.error) throw sealedStudentDetail.error;

    fixture.healthRunId = crypto.randomUUID();
    const healthSnapshot = await adminClient.from('health_snapshots').insert({
      run_id: fixture.healthRunId,
      check_name: 'auth',
      status: 'ok',
      latency_ms: 12,
      actor_user_id: masterAdminId,
    }).select('id').single();

    if (healthSnapshot.error) throw healthSnapshot.error;
    fixture.healthSnapshotId = healthSnapshot.data.id;

    fixture.syntheticRunId = crypto.randomUUID();
    const syntheticRun = await adminClient.from('synthetic_runs').insert({
      id: fixture.syntheticRunId,
      flow_name: `rls_fixture_${timestamp}`,
      status: 'ok',
      duration_ms: 25,
      actor_user_id: masterAdminId,
    }).select('id').single();

    if (syntheticRun.error) throw syntheticRun.error;

    const syntheticStep = await adminClient.from('synthetic_steps').insert({
      run_id: fixture.syntheticRunId,
      step_name: 'login',
      status: 'ok',
      latency_ms: 10,
      step_order: 1,
    });

    if (syntheticStep.error) throw syntheticStep.error;

    fixture.integrityCheckName = `RLS Fixture Integrity ${timestamp}`;
    const integrityCheck = await adminClient.from('integrity_checks').upsert({
      check_name: fixture.integrityCheckName,
      code: `RLS-${timestamp}`,
      description: 'Fixture check for control-plane RLS',
      severity: 'warning',
      query: 'select null::text as id where false',
      fix_hint: 'No action required',
      remediation_action: {},
      is_enabled: true,
    }, { onConflict: 'check_name' }).select('check_name').single();

    if (integrityCheck.error) throw integrityCheck.error;

    const integrityRun = await adminClient.from('integrity_runs').insert({
      status: 'completed',
      actor_user_id: masterAdminId,
      summary: { total: 1, passed: 1, failed: 0 },
      completed_at: new Date().toISOString(),
    }).select('id').single();

    if (integrityRun.error) throw integrityRun.error;
    fixture.integrityRunId = integrityRun.data.id;

    const integrityViolation = await adminClient.from('integrity_violations').insert({
      run_id: fixture.integrityRunId,
      check_name: fixture.integrityCheckName,
      violating_record_id: `fixture-${timestamp}`,
      details: { fixture: true },
    });

    if (integrityViolation.error) throw integrityViolation.error;

    const auditLog = await adminClient.from('admin_audit_logs').insert({
      actor_user_id: masterAdminId,
      action: 'rls_fixture',
      target_type: 'system',
      details: { fixture: true },
    }).select('id').single();

    if (auditLog.error) throw auditLog.error;
    fixture.auditLogId = auditLog.data.id;

    const systemError = await adminClient.from('system_errors').insert({
      service: 'rls-fixture',
      error_type: 'fixture',
      message: 'Fixture control-plane error',
      severity: 'error',
      metadata: { fixture: true },
    }).select('id').single();

    if (systemError.error) throw systemError.error;
    fixture.systemErrorId = systemError.data.id;
  } catch (error) {
    dbAvailable = false;
    dbUnavailableReason = error?.message || String(error);
    console.warn(`Skipping RLS verification: ${dbUnavailableReason}`);
  }
}, 60000);

afterAll(async () => {
  if (!dbAvailable) return;

  if (fixture.incidentIds.length > 0) {
    await adminClient.from('incidents').delete().in('id', fixture.incidentIds);
  }

  if (fixture.modulePlanIds.length > 0) {
    await adminClient.from('module_plans').delete().in('id', fixture.modulePlanIds);
  }

  if (fixture.systemErrorId) {
    await adminClient.from('system_errors').delete().eq('id', fixture.systemErrorId);
  }

  if (fixture.auditLogId) {
    await adminClient.from('admin_audit_logs').delete().eq('id', fixture.auditLogId);
  }

  if (fixture.integrityRunId) {
    await adminClient.from('integrity_violations').delete().eq('run_id', fixture.integrityRunId);
    await adminClient.from('integrity_runs').delete().eq('id', fixture.integrityRunId);
  }

  if (fixture.integrityCheckName) {
    await adminClient.from('integrity_checks').delete().eq('check_name', fixture.integrityCheckName);
  }

  if (fixture.syntheticRunId) {
    await adminClient.from('synthetic_steps').delete().eq('run_id', fixture.syntheticRunId);
    await adminClient.from('synthetic_runs').delete().eq('id', fixture.syntheticRunId);
  }

  if (fixture.healthSnapshotId) {
    await adminClient.from('health_snapshots').delete().eq('id', fixture.healthSnapshotId);
  }

  if (fixture.wasteLogIds.length > 0) {
    await adminClient.from('waste_logs').delete().in('id', fixture.wasteLogIds);
  }

  if (fixture.receivingShipmentIds.length > 0) {
    await adminClient.from('receiving_shipments').delete().in('id', fixture.receivingShipmentIds);
  }

  if (fixture.wasteDisposalRecordId) {
    await adminClient.from('waste_disposal_records').delete().eq('id', fixture.wasteDisposalRecordId);
  }

  if (fixture.wasteContainerId) {
    await adminClient.from('waste_entries').delete().eq('container_id', fixture.wasteContainerId);
    await adminClient.from('waste_containers').delete().eq('id', fixture.wasteContainerId);
  }

  if (fixture.onboardingItemId) {
    await adminClient.from('onboarding_progress').delete().eq('item_id', fixture.onboardingItemId);
    await adminClient.from('onboarding_items').delete().eq('id', fixture.onboardingItemId);
  }

  if (fixture.checklistId) {
    await adminClient.from('onboarding_checklists').delete().eq('id', fixture.checklistId);
  }

  if (fixture.trainingModuleId) {
    await adminClient.from('training_modules').delete().eq('id', fixture.trainingModuleId);
  }

  if (fixture.sessionId) {
    await adminClient.from('session_closeouts').delete().eq('session_id', fixture.sessionId);
    await adminClient.from('waste_disposal_evidence').delete().eq('session_id', fixture.sessionId);
    await adminClient.from('session_learning_evidence').delete().eq('session_id', fixture.sessionId);
    await adminClient.from('session_briefings').delete().eq('session_id', fixture.sessionId);
    await adminClient.from('session_readiness_signoffs').delete().eq('session_id', fixture.sessionId);
    await adminClient.from('session_materials').delete().eq('session_id', fixture.sessionId);
    await adminClient.from('lab_sessions').delete().eq('id', fixture.sessionId);
  }

  if (fixture.controlledDocumentId) {
    await adminClient.from('document_reviews').delete().eq('document_id', fixture.controlledDocumentId);
    await adminClient.from('controlled_documents').delete().eq('id', fixture.controlledDocumentId);
  }

  if (fixture.lotId) {
    await adminClient.from('lots').delete().eq('id', fixture.lotId);
  }

  if (fixture.incompatibleLotId) {
    await adminClient.from('lots').delete().eq('id', fixture.incompatibleLotId);
  }

  if (fixture.inventoryId) {
    await adminClient.from('inventory').delete().eq('id', fixture.inventoryId);
  }

  if (fixture.incompatibleInventoryId) {
    await adminClient.from('inventory').delete().eq('id', fixture.incompatibleInventoryId);
  }

  if (fixture.locationId) {
    await adminClient.from('locations').delete().eq('id', fixture.locationId);
  }

  if (fixture.moveTargetLocationId) {
    await adminClient.from('locations').delete().eq('id', fixture.moveTargetLocationId);
  }

  if (fixture.incompatibleMoveTargetLocationId) {
    await adminClient.from('locations').delete().eq('id', fixture.incompatibleMoveTargetLocationId);
  }

  if (fixture.moduleId) {
    await adminClient.from('modules').delete().eq('id', fixture.moduleId);
  }

  const ids = unique(Object.values(userIds));
  if (ids.length > 0) {
    await adminClient.from('profiles').delete().in('id', ids);
    for (const id of ids) {
      await adminClient.auth.admin.deleteUser(id);
    }
  }
}, 30000);

describe('Multi-role helper functions', () => {
  dbIt('returns both roles for a teacher + lab tech user', async () => {
    const client = await getClientFor('teacher_lab_tech');
    const userId = userIds[testUsers.teacher_lab_tech.email];

    const { data, error } = await client.rpc('user_roles_for', { target_id: userId });

    expect(error).toBeNull();
    expect(data).toEqual(expect.arrayContaining(['teacher', 'lab_tech']));
  });

  dbIt('grants additive access helpers to multi-role users', async () => {
    const client = await getClientFor('teacher_lab_tech');

    const teacherRole = await client.rpc('has_role', { required_role: 'teacher' });
    const techRole = await client.rpc('has_role', { required_role: 'lab_tech' });
    const anyRole = await client.rpc('has_any_role', { required_roles: ['director', 'lab_tech'] });
    const canManage = await client.rpc('can_manage_accounts');

    expect(teacherRole.error).toBeNull();
    expect(techRole.error).toBeNull();
    expect(anyRole.error).toBeNull();
    expect(canManage.error).toBeNull();
    expect(teacherRole.data).toBe(true);
    expect(techRole.data).toBe(true);
    expect(anyRole.data).toBe(true);
    expect(canManage.data).toBe(false);
  });

  dbIt('limits account management helpers to master_admin', async () => {
    const masterAdmin = await getClientFor('master_admin');
    const admin = await getClientFor('admin');

    const masterCanManage = await masterAdmin.rpc('can_manage_accounts');
    const adminCanManage = await admin.rpc('can_manage_accounts');

    expect(masterCanManage.error).toBeNull();
    expect(adminCanManage.error).toBeNull();
    expect(masterCanManage.data).toBe(true);
    expect(adminCanManage.data).toBe(false);
  });
});

describe('Profiles and user_roles RLS', () => {
  dbIt('allows master_admin to read another user role assignment', async () => {
    const client = await getClientFor('master_admin');
    const targetId = userIds[testUsers.teacher.email];

    const { data, error } = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', targetId);

    expect(error).toBeNull();
    expect(data).toEqual([{ role: 'teacher' }]);
  });

  dbIt('blocks admin from reading another user role assignment', async () => {
    const client = await getClientFor('admin');
    const targetId = userIds[testUsers.teacher.email];

    const { data, error } = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', targetId);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  dbIt('allows a student to update only their own profile', async () => {
    const client = await getClientFor('student');
    const studentId = userIds[testUsers.student.email];
    const teacherId = userIds[testUsers.teacher.email];

    const ownUpdate = await client
      .from('profiles')
      .update({ display_name: 'Student Updated' })
      .eq('id', studentId)
      .select('id');

    const otherUpdate = await client
      .from('profiles')
      .update({ display_name: 'Blocked Update' })
      .eq('id', teacherId)
      .select('id');

    expect(ownUpdate.error).toBeNull();
    expect(ownUpdate.data).toHaveLength(1);
    expect(otherUpdate.error).toBeNull();
    expect(otherUpdate.data).toEqual([]);
  });
});

describe('Control-plane RLS', () => {
  dbIt('allows master_admin to read control-plane records', async () => {
    const client = await getClientFor('master_admin');

    const [auditRead, healthRead, syntheticRead, syntheticStepsRead, integrityChecksRead, integrityRunsRead, integrityViolationsRead, systemErrorsRead] = await Promise.all([
      client.from('admin_audit_logs').select('id').eq('id', fixture.auditLogId),
      client.from('health_snapshots').select('id').eq('id', fixture.healthSnapshotId),
      client.from('synthetic_runs').select('id').eq('id', fixture.syntheticRunId),
      client.from('synthetic_steps').select('id').eq('run_id', fixture.syntheticRunId),
      client.from('integrity_checks').select('check_name').eq('check_name', fixture.integrityCheckName),
      client.from('integrity_runs').select('id').eq('id', fixture.integrityRunId),
      client.from('integrity_violations').select('id').eq('run_id', fixture.integrityRunId),
      client.from('system_errors').select('id').eq('id', fixture.systemErrorId),
    ]);

    expect(auditRead.error).toBeNull();
    expect(healthRead.error).toBeNull();
    expect(syntheticRead.error).toBeNull();
    expect(syntheticStepsRead.error).toBeNull();
    expect(integrityChecksRead.error).toBeNull();
    expect(integrityRunsRead.error).toBeNull();
    expect(integrityViolationsRead.error).toBeNull();
    expect(systemErrorsRead.error).toBeNull();

    expect(auditRead.data).toHaveLength(1);
    expect(healthRead.data).toHaveLength(1);
    expect(syntheticRead.data).toHaveLength(1);
    expect(syntheticStepsRead.data).toHaveLength(1);
    expect(integrityChecksRead.data).toHaveLength(1);
    expect(integrityRunsRead.data).toHaveLength(1);
    expect(integrityViolationsRead.data).toHaveLength(1);
    expect(systemErrorsRead.data).toHaveLength(1);
  });

  dbIt('blocks plain admin from reading control-plane records', async () => {
    const client = await getClientFor('admin');

    const [auditRead, healthRead, syntheticRead, syntheticStepsRead, integrityChecksRead, integrityRunsRead, integrityViolationsRead, systemErrorsRead] = await Promise.all([
      client.from('admin_audit_logs').select('id').eq('id', fixture.auditLogId),
      client.from('health_snapshots').select('id').eq('id', fixture.healthSnapshotId),
      client.from('synthetic_runs').select('id').eq('id', fixture.syntheticRunId),
      client.from('synthetic_steps').select('id').eq('run_id', fixture.syntheticRunId),
      client.from('integrity_checks').select('check_name').eq('check_name', fixture.integrityCheckName),
      client.from('integrity_runs').select('id').eq('id', fixture.integrityRunId),
      client.from('integrity_violations').select('id').eq('run_id', fixture.integrityRunId),
      client.from('system_errors').select('id').eq('id', fixture.systemErrorId),
    ]);

    expect(auditRead.error).toBeNull();
    expect(healthRead.error).toBeNull();
    expect(syntheticRead.error).toBeNull();
    expect(syntheticStepsRead.error).toBeNull();
    expect(integrityChecksRead.error).toBeNull();
    expect(integrityRunsRead.error).toBeNull();
    expect(integrityViolationsRead.error).toBeNull();
    expect(systemErrorsRead.error).toBeNull();

    expect(auditRead.data).toEqual([]);
    expect(healthRead.data).toEqual([]);
    expect(syntheticRead.data).toEqual([]);
    expect(syntheticStepsRead.data).toEqual([]);
    expect(integrityChecksRead.data).toEqual([]);
    expect(integrityRunsRead.data).toEqual([]);
    expect(integrityViolationsRead.data).toEqual([]);
    expect(systemErrorsRead.data).toEqual([]);
  });
});

describe('Inventory and waste RLS', () => {
  dbIt('prevents student inventory reads', async () => {
    const client = await getClientFor('student');
    const { data, error } = await client
      .from('inventory')
      .select('id')
      .eq('id', fixture.inventoryId);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  dbIt('allows director inventory reads but not writes', async () => {
    const client = await getClientFor('director');

    const readResult = await client
      .from('inventory')
      .select('id, name')
      .eq('id', fixture.inventoryId);

    const updateResult = await client
      .from('inventory')
      .update({ notes: 'director-should-not-write' })
      .eq('id', fixture.inventoryId)
      .select('id');

    expect(readResult.error).toBeNull();
    expect(readResult.data).toHaveLength(1);
    expect(updateResult.error).toBeNull();
    expect(updateResult.data).toEqual([]);
  });

  dbIt('grants lab-tech write access through an additive teacher + lab_tech account', async () => {
    const client = await getClientFor('teacher_lab_tech');

    const { data, error } = await client
      .from('inventory')
      .update({ notes: 'updated-by-multi-role' })
      .eq('id', fixture.inventoryId)
      .select('id, notes');

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data[0].notes).toBe('updated-by-multi-role');
  });

  dbIt('allows teacher waste-log reads but blocks student waste-log reads', async () => {
    const teacherClient = await getClientFor('teacher');
    const studentClient = await getClientFor('student');

    const teacherRead = await teacherClient
      .from('waste_logs')
      .select('id')
      .eq('id', fixture.wasteLogIds[0]);

    const studentRead = await studentClient
      .from('waste_logs')
      .select('id')
      .eq('id', fixture.wasteLogIds[0]);

    expect(teacherRead.error).toBeNull();
    expect(teacherRead.data).toHaveLength(1);
    expect(studentRead.error).toBeNull();
    expect(studentRead.data).toEqual([]);
  });

  dbIt('allows lab_tech waste-log inserts', async () => {
    const client = await getClientFor('lab_tech');
    const { data, error } = await client
      .from('waste_logs')
      .insert({
        lot_id: fixture.lotId,
        item_name: `RLS Fixture Chemical ${timestamp}`,
        description: 'lab-tech insert',
        quantity: 0.5,
        unit: 'L',
        handler_user_id: userIds[testUsers.lab_tech.email],
      })
      .select('id')
      .single();

    expect(error).toBeNull();
    expect(data?.id).toBeTruthy();
    fixture.wasteLogIds.push(data.id);
  });

  dbIt('allows lab_tech to create receiving shipment drafts', async () => {
    const client = await getClientFor('lab_tech');

    const shipmentInsert = await client
      .from('receiving_shipments')
      .insert({
        shipment_reference: `RLS-RCV-LAB-${timestamp}`,
        received_at: new Date().toISOString(),
        received_by: userIds[testUsers.lab_tech.email],
        received_by_name: testUsers.lab_tech.fullName,
        responsible_department: 'Science Department',
        status: 'draft',
      })
      .select('id')
      .single();

    expect(shipmentInsert.error).toBeNull();
    expect(shipmentInsert.data?.id).toBeTruthy();
    fixture.receivingShipmentIds.push(shipmentInsert.data.id);
  });

  dbIt('blocks teachers from reading or writing receiving shipment drafts', async () => {
    const client = await getClientFor('teacher');

    const readResult = await client
      .from('receiving_shipments')
      .select('id')
      .eq('id', fixture.receivingShipmentIds[0]);

    const insertResult = await client
      .from('receiving_shipments')
      .insert({
        shipment_reference: `RLS-RCV-TEACHER-${timestamp}`,
        received_at: new Date().toISOString(),
        received_by: userIds[testUsers.teacher.email],
        received_by_name: testUsers.teacher.fullName,
        responsible_department: 'Science Department',
        status: 'draft',
      });

    expect(readResult.error).toBeNull();
    expect(readResult.data).toEqual([]);
    expect(insertResult.error).toBeTruthy();
  });

  dbIt('blocks receiving shipment commits when a non-staff user spoofs a staff actor id', async () => {
    const client = await getClientFor('teacher');
    const shipmentInsert = await adminClient
      .from('receiving_shipments')
      .insert({
        shipment_reference: `RLS-RCV-SPOOF-${timestamp}`,
        received_at: new Date().toISOString(),
        received_by: userIds[testUsers.lab_tech.email],
        received_by_name: testUsers.lab_tech.fullName,
        responsible_department: 'Science Department',
        status: 'draft',
      })
      .select('id')
      .single();

    expect(shipmentInsert.error).toBeNull();
    expect(shipmentInsert.data?.id).toBeTruthy();
    fixture.receivingShipmentIds.push(shipmentInsert.data.id);

    const commitResult = await client.rpc('atomic_receive_shipment', {
      p_shipment_id: shipmentInsert.data.id,
      p_printer_name: 'RLS Fixture Printer',
      p_actor_user_id: userIds[testUsers.lab_tech.email],
      p_user_name: testUsers.lab_tech.fullName,
    });

    const statusResult = await adminClient
      .from('receiving_shipments')
      .select('status')
      .eq('id', shipmentInsert.data.id)
      .single();

    expect(commitResult.error).toBeTruthy();
    expect(commitResult.error.message).toContain('Only lab staff may receive shipments');
    expect(statusResult.error).toBeNull();
    expect(statusResult.data?.status).toBe('draft');
  });

  dbIt('blocks inventory moves when a non-staff user spoofs a staff actor id', async () => {
    const client = await getClientFor('teacher');

    const moveResult = await client.rpc('atomic_move_inventory', {
      p_lot_id: fixture.lotId,
      p_target_location_id: fixture.moveTargetLocationId,
      p_reason: 'teacher spoof attempt',
      p_actor_user_id: userIds[testUsers.lab_tech.email],
      p_user_name: testUsers.lab_tech.fullName,
    });

    const [lotResult, containerResult] = await Promise.all([
      adminClient.from('lots').select('location_id').eq('id', fixture.lotId).single(),
      adminClient.from('material_containers').select('location_id').eq('id', fixture.materialContainerId).single(),
    ]);

    expect(moveResult.error).toBeTruthy();
    expect(moveResult.error.message).toContain('Only lab staff may move stock containers');
    expect(lotResult.error).toBeNull();
    expect(containerResult.error).toBeNull();
    expect(lotResult.data?.location_id).toBe(fixture.locationId);
    expect(containerResult.data?.location_id).toBe(fixture.locationId);
  });

  dbIt('rejects anonymous inventory moves', async () => {
    const anonClient = createClient(supabaseUrl, anonKey);

    const moveResult = await anonClient.rpc('atomic_move_inventory', {
      p_lot_id: fixture.lotId,
      p_target_location_id: fixture.moveTargetLocationId,
      p_reason: 'anonymous move attempt',
      p_actor_user_id: userIds[testUsers.lab_tech.email],
      p_user_name: testUsers.lab_tech.fullName,
    });

    expect(moveResult.error).toBeTruthy();
  });

  dbIt('keeps high-severity incompatible inventory moves on the compliance path', async () => {
    const client = await getClientFor('lab_tech');

    const moveResult = await client.rpc('atomic_move_inventory', {
      p_lot_id: fixture.lotId,
      p_target_location_id: fixture.incompatibleMoveTargetLocationId,
      p_reason: 'incompatible fixture move',
      p_actor_user_id: userIds[testUsers.teacher.email],
      p_user_name: testUsers.teacher.fullName,
    });

    const [lotResult, containerResult] = await Promise.all([
      adminClient.from('lots').select('location_id').eq('id', fixture.lotId).single(),
      adminClient.from('material_containers').select('location_id').eq('id', fixture.materialContainerId).single(),
    ]);

    expect(moveResult.error).toBeTruthy();
    expect(moveResult.error.message).toContain('Storage placement failed due to incompatible neighboring classes');
    expect(lotResult.error).toBeNull();
    expect(containerResult.error).toBeNull();
    expect(lotResult.data?.location_id).toBe(fixture.locationId);
    expect(containerResult.data?.location_id).toBe(fixture.locationId);
  });

  dbIt('allows lab_tech inventory moves and records the authenticated actor', async () => {
    const client = await getClientFor('lab_tech');

    const moveResult = await client.rpc('atomic_move_inventory', {
      p_lot_id: fixture.lotId,
      p_target_location_id: fixture.moveTargetLocationId,
      p_reason: 'authorized fixture move',
      p_actor_user_id: userIds[testUsers.teacher.email],
      p_user_name: testUsers.teacher.fullName,
    });

    const [lotResult, containerResult, eventResult] = await Promise.all([
      adminClient.from('lots').select('location_id').eq('id', fixture.lotId).single(),
      adminClient
        .from('material_containers')
        .select('location_id, current_custodian_user_id, current_custodian_name, last_verified_by')
        .eq('id', fixture.materialContainerId)
        .single(),
      adminClient
        .from('container_events')
        .select('actor_user_id, user_name')
        .eq('container_id', fixture.materialContainerId)
        .eq('event_type', 'moved')
        .order('created_at', { ascending: false })
        .limit(1)
        .single(),
    ]);

    expect(moveResult.error).toBeNull();
    expect(moveResult.data?.success).toBe(true);
    expect(lotResult.error).toBeNull();
    expect(containerResult.error).toBeNull();
    expect(eventResult.error).toBeNull();
    expect(lotResult.data?.location_id).toBe(fixture.moveTargetLocationId);
    expect(containerResult.data?.location_id).toBe(fixture.moveTargetLocationId);
    expect(containerResult.data?.current_custodian_user_id).toBe(userIds[testUsers.lab_tech.email]);
    expect(containerResult.data?.last_verified_by).toBe(userIds[testUsers.lab_tech.email]);
    expect(containerResult.data?.current_custodian_name).toBe(testUsers.lab_tech.fullName);
    expect(eventResult.data?.actor_user_id).toBe(userIds[testUsers.lab_tech.email]);
    expect(eventResult.data?.user_name).toBe(testUsers.lab_tech.fullName);
  });

  dbIt('allows teachers to read material containers but blocks direct writes', async () => {
    const client = await getClientFor('teacher');

    const readResult = await client
      .from('material_containers')
      .select('id, status')
      .eq('id', fixture.materialContainerId);

    const updateResult = await client
      .from('material_containers')
      .update({ notes: 'teacher-should-not-write' })
      .eq('id', fixture.materialContainerId)
      .select('id');

    expect(readResult.error).toBeNull();
    expect(readResult.data).toHaveLength(1);
    expect(updateResult.error).toBeNull();
    expect(updateResult.data).toEqual([]);
  });

  dbIt('allows lab_tech to update material containers and record waste disposal evidence', async () => {
    const client = await getClientFor('lab_tech');

    const containerUpdate = await client
      .from('material_containers')
      .update({ notes: 'verified-by-lab-tech' })
      .eq('id', fixture.materialContainerId)
      .select('id, notes');

    const disposalInsert = await client
      .from('waste_disposal_records')
      .insert({
        waste_container_id: fixture.wasteContainerId,
        contractor_name: 'Fixture Contractor',
        pickup_date: new Date().toISOString(),
        receipt_reference: `RLS-REC-${timestamp}`,
        closure_confirmed: true,
        documented_by: userIds[testUsers.lab_tech.email],
      })
      .select('id')
      .single();

    expect(containerUpdate.error).toBeNull();
    expect(containerUpdate.data).toHaveLength(1);
    expect(containerUpdate.data[0].notes).toBe('verified-by-lab-tech');

    expect(disposalInsert.error).toBeNull();
    expect(disposalInsert.data?.id).toBeTruthy();
    fixture.wasteDisposalRecordId = disposalInsert.data.id;
  });

  dbIt('blocks teachers from writing waste disposal records', async () => {
    const client = await getClientFor('teacher');

    const insertResult = await client
      .from('waste_disposal_records')
      .insert({
        waste_container_id: fixture.wasteContainerId,
        contractor_name: 'Teacher Contractor',
        pickup_date: new Date().toISOString(),
        documented_by: userIds[testUsers.teacher.email],
      });

    expect(insertResult.error).toBeTruthy();
  });
});

describe('Curriculum and training RLS', () => {
  dbIt('allows teacher module-planning inserts', async () => {
    const client = await getClientFor('teacher');
    const { data, error } = await client
      .from('module_plans')
      .insert({
        module_id: fixture.moduleId,
        planned_for: '2026-04-01',
        class_size: 24,
        notes: 'teacher plan',
        teacher_user_id: userIds[testUsers.teacher.email],
      })
      .select('id')
      .single();

    expect(error).toBeNull();
    expect(data?.id).toBeTruthy();
    fixture.modulePlanIds.push(data.id);
  });

  dbIt('blocks student module-planning inserts', async () => {
    const client = await getClientFor('student');
    const { error } = await client
      .from('module_plans')
      .insert({
        module_id: fixture.moduleId,
        planned_for: '2026-04-01',
        class_size: 24,
        notes: 'student plan',
        teacher_user_id: userIds[testUsers.student.email],
      });

    expect(error).toBeTruthy();
  });

  dbIt('allows authenticated students to read training content and write their own onboarding progress', async () => {
    const client = await getClientFor('student');
    const studentId = userIds[testUsers.student.email];

    const trainingRead = await client
      .from('training_modules')
      .select('id')
      .eq('id', fixture.trainingModuleId);

    const progressWrite = await client
      .from('onboarding_progress')
      .upsert({
        user_id: studentId,
        item_id: fixture.onboardingItemId,
      }, { onConflict: 'user_id,item_id' })
      .select('id')
      .single();

    expect(trainingRead.error).toBeNull();
    expect(trainingRead.data).toHaveLength(1);
    expect(progressWrite.error).toBeNull();
    expect(progressWrite.data?.id).toBeTruthy();
  });
});

describe('Practical science session and sealed-case RLS', () => {
  dbIt('allows teachers to read practical session records but blocks students', async () => {
    const teacherClient = await getClientFor('teacher');
    const studentClient = await getClientFor('student');

    const teacherRead = await teacherClient
      .from('lab_sessions')
      .select('id, session_code')
      .eq('id', fixture.sessionId);

    const studentRead = await studentClient
      .from('lab_sessions')
      .select('id')
      .eq('id', fixture.sessionId);

    expect(teacherRead.error).toBeNull();
    expect(teacherRead.data).toHaveLength(1);
    expect(studentRead.error).toBeNull();
    expect(studentRead.data).toEqual([]);
  });

  dbIt('allows teachers to maintain controlled documents for module sessions', async () => {
    const client = await getClientFor('teacher');

    const { data, error } = await client
      .from('controlled_documents')
      .insert({
        document_type: 'work_instruction',
        title: `Teacher Fixture Document ${timestamp}`,
        module_id: fixture.moduleId,
        version: '1.1',
        status: 'approved',
        effective_at: new Date().toISOString(),
        owner_user_id: userIds[testUsers.teacher.email],
      })
      .select('id')
      .single();

    expect(error).toBeNull();
    expect(data?.id).toBeTruthy();

    await adminClient.from('controlled_documents').delete().eq('id', data.id);
  });

  dbIt('blocks unassigned teachers from reading sealed student incidents while allowing directors', async () => {
    const teacherClient = await getClientFor('teacher');
    const directorClient = await getClientFor('director');

    const teacherRead = await teacherClient
      .from('incidents')
      .select('id')
      .eq('id', fixture.sealedStudentIncidentId);

    const directorRead = await directorClient
      .from('incidents')
      .select('id')
      .eq('id', fixture.sealedStudentIncidentId);

    expect(teacherRead.error).toBeNull();
    expect(teacherRead.data).toEqual([]);
    expect(directorRead.error).toBeNull();
    expect(directorRead.data).toHaveLength(1);
  });
});

describe('Incident RLS', () => {
  dbIt('allows students to report incidents for themselves', async () => {
    const client = await getClientFor('student');
    const incidentId = crypto.randomUUID();
    const { error } = await client
      .from('incidents')
      .insert({
        id: incidentId,
        incident_type: 'spill',
        severity: 'low',
        status: 'open',
        location_id: fixture.locationId,
        reported_by: userIds[testUsers.student.email],
        summary: 'student-submitted incident',
      });

    expect(error).toBeNull();
    fixture.incidentIds.push(incidentId);
  });

  dbIt('allows directors to read incidents', async () => {
    const client = await getClientFor('director');
    const { data, error } = await client
      .from('incidents')
      .select('id, status')
      .eq('id', fixture.incidentIds[0]);

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });

  dbIt('allows a multi-role teacher + lab_tech account to close incidents', async () => {
    const client = await getClientFor('teacher_lab_tech');
    const { data, error } = await client
      .from('incidents')
      .update({ status: 'closed' })
      .eq('id', fixture.incidentIds[0])
      .select('id, status');

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data[0].status).toBe('closed');
  });
});
