// OpenAPI 3.0 spec for the Media Space API
export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Media Space API',
    version: '1.0.0',
    description: 'Ghana billboard marketplace API — boards, bookings, payments (Paystack), inquiries, admin. Developer: MindsEYE Cr8tive Limited.',
  },
  servers: [{ url: 'http://localhost:4000' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, name: { type: 'string' }, email: { type: 'string' },
          role: { type: 'string', enum: ['advertiser', 'owner'] },
          company: { type: 'string' }, phone: { type: 'string' }, isAdmin: { type: 'boolean' },
        },
      },
      Board: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, company: { type: 'string' }, contactName: { type: 'string' },
          phone: { type: 'string' }, whatsapp: { type: 'string' }, email: { type: 'string' },
          city: { type: 'string' }, area: { type: 'string' },
          type: { type: 'string', enum: ['static', 'digital', 'mobile', 'banner'] },
          size: { type: 'string' }, impressions: { type: 'integer' },
          price: { type: 'integer', description: 'Monthly price in GHS' },
          period: { type: 'string' }, availableFrom: { type: 'string', format: 'date' },
          description: { type: 'string' }, image: { type: 'string' },
          status: { type: 'string', enum: ['pending_payment', 'active', 'suspended'] },
          featured: { type: 'integer' },
        },
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, board_id: { type: 'integer' },
          start_date: { type: 'string', format: 'date' }, end_date: { type: 'string', format: 'date' },
          months: { type: 'number' }, amount: { type: 'integer', description: 'Pesewas' },
          commission_percent: { type: 'number' },
          status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'paid', 'cancelled'] },
        },
      },
      Error: { type: 'object', properties: { error: { type: 'string' } } },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/config': {
      get: {
        summary: 'Public config', security: [],
        responses: { 200: { description: 'listingFeeGhs, paymentsEnabled, commissionPercent' } },
      },
    },
    '/api/auth/register': {
      post: {
        summary: 'Register account', security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password', 'role'], properties: {
          name: { type: 'string' }, email: { type: 'string' }, password: { type: 'string', minLength: 8 },
          role: { type: 'string', enum: ['advertiser', 'owner'] },
          company: { type: 'string' }, phone: { type: 'string' },
        } } } } },
        responses: { 201: { description: '{ token, user }' }, 400: { $ref: '#/components/schemas/Error' }, 409: { $ref: '#/components/schemas/Error' } },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Log in', security: [],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } } } } },
        responses: { 200: { description: '{ token, user }' }, 401: { $ref: '#/components/schemas/Error' }, 403: { description: 'Account suspended' } },
      },
    },
    '/api/auth/me': {
      get: { summary: 'Current user', responses: { 200: { description: '{ user }' } } },
    },
    '/api/boards': {
      get: {
        summary: 'Search active boards', security: [],
        parameters: [
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'area', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['static', 'digital', 'mobile', 'banner'] } },
          { name: 'maxPrice', in: 'query', schema: { type: 'integer' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['featured', 'price-asc', 'price-desc', 'impressions', 'area'] } },
        ],
        responses: { 200: { description: '{ boards: Board[] }' } },
      },
      post: {
        summary: 'Create board (owner)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Board' } } } },
        responses: { 201: { description: '{ board } — status pending_payment until listing fee is paid' }, 400: { $ref: '#/components/schemas/Error' } },
      },
    },
    '/api/boards/mine': { get: { summary: 'My boards (owner, all statuses)' } },
    '/api/boards/{id}': {
      get: { summary: 'Board detail', security: [], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }] },
      patch: { summary: 'Update own board (owner)' },
      delete: { summary: 'Delete own board (owner)' },
    },
    '/api/boards/{id}/availability': {
      get: {
        summary: 'Check date availability', security: [],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'start', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
          { name: 'end', in: 'query', required: true, schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: { description: '{ available, conflicts }' } },
      },
    },
    '/api/bookings': {
      get: { summary: 'N/A — use /mine or /owner' },
      post: {
        summary: 'Request a booking (advertiser)',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['boardId', 'startDate', 'endDate'], properties: {
          boardId: { type: 'integer' }, startDate: { type: 'string', format: 'date' }, endDate: { type: 'string', format: 'date' },
        } } } } },
        responses: { 201: { description: '{ booking }' }, 409: { description: 'Dates already booked' } },
      },
    },
    '/api/bookings/mine': { get: { summary: 'My bookings (advertiser)' } },
    '/api/bookings/owner': { get: { summary: 'Booking requests on my boards (owner)' } },
    '/api/bookings/{id}': {
      patch: {
        summary: 'Approve/reject booking (board owner)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['action'], properties: { action: { type: 'string', enum: ['approve', 'reject'] } } } } } },
      },
    },
    '/api/bookings/{id}/pay': {
      post: {
        summary: 'Initialize booking payment (advertiser, approved bookings only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: '{ reference, authorizationUrl?, mock } — redirect to authorizationUrl for Paystack checkout' } },
      },
    },
    '/api/bookings/payments/verify/{reference}': {
      get: { summary: 'Verify booking payment after Paystack redirect' },
    },
    '/api/payments/initialize': {
      post: {
        summary: 'Pay board listing fee (owner)',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['boardId'], properties: { boardId: { type: 'integer' } } } } } },
        responses: { 200: { description: '{ reference, authorizationUrl?, mock }' } },
      },
    },
    '/api/payments/verify/{reference}': { get: { summary: 'Verify listing payment' } },
    '/api/payments/mine': { get: { summary: 'My payment history (owner)' } },
    '/api/payments/subaccount': {
      post: {
        summary: 'Link payout bank account → Paystack subaccount (owner)',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['bankCode', 'accountNumber'], properties: {
          bankCode: { type: 'string' }, accountNumber: { type: 'string' },
        } } } } },
        responses: { 200: { description: '{ subaccountCode }' } },
      },
    },
    '/api/payments/webhook': {
      post: {
        summary: 'Paystack webhook (HMAC-SHA512 verified)', security: [],
        description: 'Receives charge.success events; settles listing and booking payments.',
      },
    },
    '/api/inquiries': {
      post: {
        summary: 'Send inquiry to board owner',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['boardId', 'name', 'email', 'message'], properties: {
          boardId: { type: 'integer' }, name: { type: 'string' }, email: { type: 'string' },
          phone: { type: 'string' }, message: { type: 'string' },
        } } } } },
      },
    },
    '/api/inquiries/mine': { get: { summary: 'Inquiries on my boards (owner)' } },
    '/api/inquiries/sent': { get: { summary: 'Inquiries I sent (advertiser)' } },
    '/api/inquiries/{id}/status': {
      patch: {
        summary: 'Mark inquiry read/archived (owner)',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['new', 'read', 'archived'] } } } } } },
      },
    },
    '/api/admin/stats': { get: { summary: 'Platform statistics (admin)' } },
    '/api/admin/users': { get: { summary: 'All users (admin)' } },
    '/api/admin/users/{id}': {
      patch: { summary: 'Suspend/activate user (admin)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { isActive: { type: 'boolean' } } } } } } },
    },
    '/api/admin/boards': { get: { summary: 'All boards (admin)' } },
    '/api/admin/boards/{id}': {
      patch: { summary: 'Set board status (admin)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['active', 'suspended', 'pending_payment'] } } } } } } },
      delete: { summary: 'Delete board (admin)' },
    },
    '/api/admin/bookings': { get: { summary: 'All bookings (admin)' } },
    '/api/admin/bookings/{id}': { patch: { summary: 'Cancel booking (admin)' } },
    '/api/admin/transactions': { get: { summary: 'All payments (admin)' } },
    '/api/admin/inquiries': { get: { summary: 'All inquiries (admin)' } },
  },
};
