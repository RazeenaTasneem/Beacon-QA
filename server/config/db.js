import mongoose from 'mongoose';

const errorNames = new Set([
  'Error', 'TypeError', 'MongoParseError', 'MongoServerError', 'MongoNetworkError',
  'MongoNetworkTimeoutError', 'MongoServerSelectionError', 'MongooseServerSelectionError',
  'MongoInvalidArgumentError', 'MongoAPIError'
]);

const guidance = new Map([
  ['EACCES', 'Outbound connection denied. Check firewall and runtime network permissions.'],
  ['EPERM', 'Connection blocked by system permissions.'],
  ['ENOTFOUND', 'Hostname lookup failed. Check DNS and the cluster address.'],
  ['EAI_AGAIN', 'Temporary DNS failure. Retry the lookup.'],
  ['ETIMEOUT', 'Network operation timed out. Check DNS and network connectivity.'],
  ['ETIMEDOUT', 'Connection timed out. Check routing and Atlas network access.'],
  ['ECONNREFUSED', 'Connection refused. Check network access and cluster availability.'],
  ['ECONNRESET', 'Connection reset. Check TLS and Atlas network access.'],
  ['ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR', 'TLS handshake failed. Check Atlas network access and TLS settings.'],
  ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'TLS certificate verification failed. Check the certificate chain.'],
  [18, 'Atlas rejected the connection. Review database user configuration.'],
  [8000, 'Atlas returned a server error. Review cluster and database user configuration.']
]);

function connectionError(error) {
  // Server selection can wrap a separate network error for each node.
  const servers = error?.reason?.servers;
  const failures = servers instanceof Map ? Array.from(servers.values(), s => s.error) : [];
  const candidates = [error, ...failures].flatMap(e => [e, e?.cause, e?.cause?.cause]);
  const cause = candidates.find(e => guidance.has(e?.code)) ?? error;
  const name = errorNames.has(error?.name) ? error.name : 'MongoDBError';
  const code = guidance.has(cause?.code) || Number.isSafeInteger(cause?.code)
    ? cause.code : 'UNKNOWN';
  const dnsTimeout = code === 'ETIMEOUT' && ['querySrv', 'queryTxt'].includes(cause.syscall);
  const hint = guidance.get(code) ?? (name === 'MongoParseError'
    ? 'Check the MongoDB URI format and options.'
    : 'Check MongoDB configuration and Atlas network access.');
  const message = dnsTimeout
    ? 'MongoDB DNS lookup timed out. Check DNS and network connectivity.'
    : `MongoDB connection failed. ${hint}`;
  // Never forward driver text, stack, or cause to the startup logger.
  return Object.assign(new Error(message), { name, code });
}

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri?.trim()) {
    throw new Error('MONGODB_URI is required. Set it in server/.env.');
  }

  try {
    await mongoose.connect(uri);
  } catch (error) {
    throw connectionError(error);
  }
}
