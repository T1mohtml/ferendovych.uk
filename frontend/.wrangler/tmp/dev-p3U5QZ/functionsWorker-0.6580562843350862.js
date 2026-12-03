var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/pages-8d0bGz/functionsWorker-0.6580562843350862.mjs
import { Writable } from "node:stream";
import { EventEmitter } from "node:events";
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
__name2(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name2(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
__name2(notImplemented, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");
__name2(notImplementedClass, "notImplementedClass");
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  static {
    __name2(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark2");
  }
  static {
    __name2(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  static {
    __name2(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  static {
    __name2(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  static {
    __name2(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  static {
    __name2(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw /* @__PURE__ */ createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  static {
    __name2(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw /* @__PURE__ */ createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw /* @__PURE__ */ createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;
var noop_default = Object.assign(() => {
}, { __unenv__: true });
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;
globalThis.console = console_default;
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name2(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime2"), "hrtime"), { bigint: /* @__PURE__ */ __name2(/* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint"), "bigint") });
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  static {
    __name2(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  static {
    __name2(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env2) {
    return 1;
  }
  hasColors(count3, env2) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};
var NODE_VERSION = "22.14.0";
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "_Process");
  }
  static {
    __name2(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd2) {
    this.#cwd = cwd2;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw /* @__PURE__ */ createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw /* @__PURE__ */ createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw /* @__PURE__ */ createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw /* @__PURE__ */ createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw /* @__PURE__ */ createNotImplementedError("process.kill");
  }
  abort() {
    throw /* @__PURE__ */ createNotImplementedError("process.abort");
  }
  dlopen() {
    throw /* @__PURE__ */ createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw /* @__PURE__ */ createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw /* @__PURE__ */ createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw /* @__PURE__ */ createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw /* @__PURE__ */ createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw /* @__PURE__ */ createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw /* @__PURE__ */ createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw /* @__PURE__ */ createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw /* @__PURE__ */ createNotImplementedError("process.openStdin");
  }
  assert() {
    throw /* @__PURE__ */ createNotImplementedError("process.assert");
  }
  binding() {
    throw /* @__PURE__ */ createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name2(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert: assert2,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;
globalThis.process = process_default;
function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse, "jsonResponse");
__name2(jsonResponse, "jsonResponse");
function getArcadeDirectory(env2) {
  if (!env2.ARCADE_DIRECTORY) return null;
  return env2.ARCADE_DIRECTORY.get(
    env2.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
}
__name(getArcadeDirectory, "getArcadeDirectory");
__name2(getArcadeDirectory, "getArcadeDirectory");
async function resolveArcadeChatProfile(request, env2) {
  const directory = getArcadeDirectory(env2);
  if (!directory) {
    return { error: jsonResponse({ error: "The arcade profile service is not configured." }, 503) };
  }
  const cookie = request.headers.get("Cookie") || "";
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) {
    return { error: jsonResponse({ error: "Choose a nickname or sign in before using Arcade chat." }, 401) };
  }
  const response3 = await directory.fetch(new Request("https://directory/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken: session })
  }));
  const result = await response3.json();
  if (!response3.ok) return { error: jsonResponse(result, response3.status) };
  if (!/^[0-9a-f-]{36}$/i.test(result?.user?.id || "") || typeof result.user.username !== "string") {
    return { error: jsonResponse({ error: "The arcade profile could not be verified." }, 502) };
  }
  return { profile: result.user };
}
__name(resolveArcadeChatProfile, "resolveArcadeChatProfile");
__name2(resolveArcadeChatProfile, "resolveArcadeChatProfile");
var textEncoder = new TextEncoder();
var toBase64Url = /* @__PURE__ */ __name2((bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}, "toBase64Url");
var fromBase64Url = /* @__PURE__ */ __name2((value) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4 || 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}, "fromBase64Url");
var timingSafeEqual = /* @__PURE__ */ __name2((a, b) => {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i += 1) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return out === 0;
}, "timingSafeEqual");
var getAuthSecret = /* @__PURE__ */ __name2((env2) => String(env2.ADMIN_SESSION_SECRET || env2.ADMIN_PASSWORD || ""), "getAuthSecret");
var signPayload = /* @__PURE__ */ __name2(async (payloadB64, secret) => {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, textEncoder.encode(payloadB64));
  return toBase64Url(new Uint8Array(signature));
}, "signPayload");
var issueAdminToken = /* @__PURE__ */ __name2(async (env2, ttlSeconds = 2 * 60 * 60) => {
  const secret = getAuthSecret(env2);
  if (!secret) throw new Error("Admin auth secret is not configured");
  const now = Math.floor(Date.now() / 1e3);
  const payload = {
    scope: "admin",
    iat: now,
    exp: now + ttlSeconds
  };
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signatureB64 = await signPayload(payloadB64, secret);
  return `${payloadB64}.${signatureB64}`;
}, "issueAdminToken");
var verifyAdminToken = /* @__PURE__ */ __name2(async (token, env2) => {
  const secret = getAuthSecret(env2);
  if (!secret || !token || !token.includes(".")) return false;
  const [payloadB64, providedSig] = token.split(".");
  if (!payloadB64 || !providedSig) return false;
  const expectedSig = await signPayload(payloadB64, secret);
  if (!timingSafeEqual(expectedSig, providedSig)) return false;
  try {
    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(payloadJson);
    const now = Math.floor(Date.now() / 1e3);
    return payload?.scope === "admin" && Number(payload?.exp) > now;
  } catch {
    return false;
  }
}, "verifyAdminToken");
var isPrimaryAdminAuthorized = /* @__PURE__ */ __name2(async (request, env2) => {
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (await verifyAdminToken(token, env2)) return true;
  }
  const adminKey = request.headers.get("Admin-Key");
  return Boolean(env2.ADMIN_PASSWORD) && adminKey === env2.ADMIN_PASSWORD;
}, "isPrimaryAdminAuthorized");
var unauthorizedResponse = /* @__PURE__ */ __name2(() => jsonResponse({ error: "Unauthorized" }, 401), "unauthorizedResponse");
var requirePrimaryAdminAuth = /* @__PURE__ */ __name2(async (request, env2) => await isPrimaryAdminAuthorized(request, env2) ? null : unauthorizedResponse(), "requirePrimaryAdminAuth");
var requireAdminAuth = /* @__PURE__ */ __name2(async (request, env2) => {
  if (await isPrimaryAdminAuthorized(request, env2)) return null;
  const { profile: profile3, error: error3 } = await resolveArcadeChatProfile(request, env2);
  if (error3) return error3.status === 401 ? unauthorizedResponse() : error3;
  if (!profile3) return unauthorizedResponse();
  const directory = getArcadeDirectory(env2);
  if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
  const response3 = await directory.fetch(new Request("https://directory/chat/admin/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profileId: profile3.id })
  }));
  if (!response3.ok) {
    return jsonResponse({ error: "Could not verify Arcade administrator access." }, 503);
  }
  const result = await response3.json();
  return result?.isAdmin === true ? null : unauthorizedResponse();
}, "requireAdminAuth");
var isAdminAuthorized = /* @__PURE__ */ __name2(async (request, env2) => {
  if (await isPrimaryAdminAuthorized(request, env2)) return true;
  const cookie = request.headers.get("Cookie") || "";
  if (!cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)) {
    return false;
  }
  const unauthorized = await requireAdminAuth(request, env2);
  if (!unauthorized) return true;
  if (unauthorized.status === 401) return false;
  throw new Error("Could not verify Arcade administrator access.");
}, "isAdminAuthorized");
var ensureBaseTables = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS banned_ips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL UNIQUE,
      reason TEXT,
      expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS banned_asns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asn TEXT NOT NULL UNIQUE,
      reason TEXT,
      expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS abuse_scores (
      ip_address TEXT PRIMARY KEY,
      score INTEGER NOT NULL DEFAULT 0,
      last_event TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS subnet_rate_limits (
      subnet_key TEXT PRIMARY KEY,
      hit_count INTEGER NOT NULL DEFAULT 0,
      window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS request_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT,
      path TEXT,
      method TEXT,
      user_agent TEXT,
      country TEXT,
      city TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureBaseTables");
var fetchSingleNumber = /* @__PURE__ */ __name2(async (env2, query) => {
  const { results } = await env2.DB.prepare(query).run();
  const row = results?.[0] || {};
  const value = Object.values(row)[0];
  return Number(value || 0);
}, "fetchSingleNumber");
var onRequestGet = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await ensureBaseTables(env2);
    const [
      namesCount,
      bannedIpsCount,
      bannedAsnsCount,
      highRiskCount,
      subnetRows,
      settingsRows,
      liveUniqueVisitors5m,
      liveUniqueVisitors15m,
      pageViews5m,
      apiRequests5m,
      topPathsRows,
      recentVisitorsRows,
      trafficByCountryRows
    ] = await Promise.all([
      fetchSingleNumber(env2, "SELECT COUNT(*) AS c FROM names"),
      fetchSingleNumber(env2, "SELECT COUNT(*) AS c FROM banned_ips WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')"),
      fetchSingleNumber(env2, "SELECT COUNT(*) AS c FROM banned_asns WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')"),
      fetchSingleNumber(env2, "SELECT COUNT(*) AS c FROM abuse_scores WHERE score >= 5"),
      env2.DB.prepare("SELECT subnet_key, hit_count, window_start FROM subnet_rate_limits ORDER BY hit_count DESC LIMIT 8").run(),
      env2.DB.prepare("SELECT key, value FROM site_settings WHERE key IN ('guestbook_locked','guestbook_lock_message','cooldown_enabled','cooldown_minutes','subnet_protection_enabled','auto_ban_enabled','under_construction_enabled','under_construction_title','under_construction_message','announcement_enabled','announcement_message','hide_navigation_enabled','arcade_link_enabled')").run(),
      fetchSingleNumber(env2, "SELECT COUNT(DISTINCT ip_address) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-5 minutes') AND path NOT LIKE '/api/%'"),
      fetchSingleNumber(env2, "SELECT COUNT(DISTINCT ip_address) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-15 minutes') AND path NOT LIKE '/api/%'"),
      fetchSingleNumber(env2, "SELECT COUNT(*) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-5 minutes') AND path NOT LIKE '/api/%'"),
      fetchSingleNumber(env2, "SELECT COUNT(*) AS c FROM request_events WHERE datetime(created_at) >= datetime('now', '-5 minutes') AND path LIKE '/api/%'"),
      env2.DB.prepare(
        `SELECT path, COUNT(*) AS hits
         FROM request_events
         WHERE datetime(created_at) >= datetime('now', '-5 minutes')
         GROUP BY path
         ORDER BY hits DESC
         LIMIT 12`
      ).run(),
      env2.DB.prepare(
        `SELECT ip_address, country, city, MAX(created_at) AS last_seen, COUNT(*) AS hits_15m
         FROM request_events
         WHERE datetime(created_at) >= datetime('now', '-15 minutes')
           AND path NOT LIKE '/api/%'
         GROUP BY ip_address, country, city
         ORDER BY last_seen DESC
         LIMIT 15`
      ).run(),
      env2.DB.prepare(
        `SELECT COALESCE(country, 'Unknown') AS country, COUNT(*) AS hits
         FROM request_events
         WHERE datetime(created_at) >= datetime('now', '-15 minutes')
           AND path NOT LIKE '/api/%'
         GROUP BY country
         ORDER BY hits DESC
         LIMIT 10`
      ).run()
    ]);
    const settingsMap = new Map((settingsRows.results || []).map((row) => [row.key, row.value]));
    const diagnostics = {
      serverTime: (/* @__PURE__ */ new Date()).toISOString(),
      runtime: {
        platform: "Cloudflare Workers / Pages Functions",
        hasD1: Boolean(env2.DB)
      },
      requestContext: {
        ip: request.headers.get("CF-Connecting-IP") || null,
        country: request.headers.get("CF-IPCountry") || request.cf?.country || null,
        city: request.cf?.city || null,
        asn: request.cf?.asn || null,
        colo: request.cf?.colo || null,
        tlsVersion: request.cf?.tlsVersion || null,
        httpProtocol: request.cf?.httpProtocol || null
      },
      securityStats: {
        namesCount,
        activeIpBans: bannedIpsCount,
        activeAsnBans: bannedAsnsCount,
        highRiskIps: highRiskCount,
        busiestSubnets: subnetRows.results || []
      },
      traffic: {
        window: {
          liveUsers5m: liveUniqueVisitors5m,
          liveUsers15m: liveUniqueVisitors15m,
          pageViews5m,
          apiRequests5m
        },
        topPaths5m: topPathsRows.results || [],
        recentVisitors15m: recentVisitorsRows.results || [],
        countries15m: trafficByCountryRows.results || []
      },
      settings: {
        guestbookLocked: settingsMap.get("guestbook_locked") === "1",
        guestbookLockMessage: settingsMap.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
        cooldownEnabled: settingsMap.get("cooldown_enabled") !== "0",
        cooldownMinutes: Number(settingsMap.get("cooldown_minutes") || 5),
        subnetProtectionEnabled: settingsMap.get("subnet_protection_enabled") !== "0",
        autoBanEnabled: settingsMap.get("auto_ban_enabled") !== "0",
        underConstructionEnabled: settingsMap.get("under_construction_enabled") === "1",
        underConstructionTitle: settingsMap.get("under_construction_title") || "Under Construction",
        announcementEnabled: settingsMap.get("announcement_enabled") === "1",
        hideNavigationEnabled: settingsMap.get("hide_navigation_enabled") === "1",
        arcadeLinkEnabled: settingsMap.get("arcade_link_enabled") === "1"
      },
      environmentFlags: {
        hasAdminPassword: Boolean(env2.ADMIN_PASSWORD),
        hasTurnstileSecret: Boolean(env2.TURNSTILE_SECRET_KEY),
        hasDiscordWebhook: Boolean(env2.DISCORD_WEBHOOK_URL)
      }
    };
    return new Response(JSON.stringify(diagnostics), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var ensureOperationsTable = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureOperationsTable");
var onRequestGet2 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await ensureOperationsTable(env2);
    const { results: recent } = await env2.DB.prepare(
      `SELECT id, op_name, actor_type, actor, target, details, status, created_at
       FROM operations_log
       ORDER BY id DESC
       LIMIT 120`
    ).run();
    const { results: activeWindow } = await env2.DB.prepare(
      `SELECT op_name, COUNT(*) AS count
       FROM operations_log
       WHERE datetime(created_at) >= datetime('now', '-5 minutes')
       GROUP BY op_name
       ORDER BY count DESC
       LIMIT 12`
    ).run();
    return new Response(JSON.stringify({
      window: "last_5_minutes",
      activeOperations: activeWindow || [],
      recentOperations: recent || []
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var ensureSettingsTable = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTable");
var upsertSetting = /* @__PURE__ */ __name2(async (env2, key, value) => {
  await env2.DB.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = CURRENT_TIMESTAMP`
  ).bind(key, value).run();
}, "upsertSetting");
var getSettings = /* @__PURE__ */ __name2(async (env2) => {
  const { results } = await env2.DB.prepare(
    `SELECT key, value FROM site_settings WHERE key IN (
      'guestbook_locked',
      'guestbook_lock_message',
      'cooldown_enabled',
      'cooldown_minutes',
      'subnet_protection_enabled',
      'auto_ban_enabled',
      'under_construction_enabled',
      'under_construction_title',
      'under_construction_message',
      'announcement_enabled',
      'announcement_message',
      'hide_navigation_enabled',
      'arcade_link_enabled',
      'arcade_demo_pin'
    )`
  ).run();
  const map = new Map((results || []).map((row) => [row.key, row.value]));
  const cooldownMinutesRaw = Number(map.get("cooldown_minutes"));
  const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
  return {
    guestbook_locked: map.get("guestbook_locked") === "1",
    guestbook_lock_message: map.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
    cooldown_enabled: map.get("cooldown_enabled") !== "0",
    cooldown_minutes: cooldownMinutes,
    subnet_protection_enabled: map.get("subnet_protection_enabled") !== "0",
    auto_ban_enabled: map.get("auto_ban_enabled") !== "0",
    under_construction_enabled: map.get("under_construction_enabled") === "1",
    under_construction_title: map.get("under_construction_title") || "Under Construction",
    under_construction_message: map.get("under_construction_message") || "This website is currently under construction. Please check back soon.",
    announcement_enabled: map.get("announcement_enabled") === "1",
    announcement_message: map.get("announcement_message") || "",
    hide_navigation_enabled: map.get("hide_navigation_enabled") === "1",
    arcade_link_enabled: map.get("arcade_link_enabled") === "1",
    arcade_demo_pin: map.get("arcade_demo_pin") || "5643"
  };
}, "getSettings");
var onRequestGet3 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await ensureSettingsTable(env2);
    const settings = await getSettings(env2);
    return new Response(JSON.stringify(settings), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var onRequestPost = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await ensureSettingsTable(env2);
    const body = await request.json();
    const currentSettings = await getSettings(env2);
    if (Object.hasOwn(body || {}, "arcadeDemoPin") && (typeof body.arcadeDemoPin !== "string" || !/^\d{4}$/.test(body.arcadeDemoPin))) {
      return new Response(JSON.stringify({ error: "The Arcade demo PIN must be exactly four digits." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const guestbookLocked = Boolean(body?.guestbookLocked);
    const guestbookLockMessage = String(body?.guestbookLockMessage || "Guestbook is temporarily locked by admin.").trim();
    const cooldownEnabled = body?.cooldownEnabled !== false;
    const cooldownMinutesRaw = Number(body?.cooldownMinutes);
    const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
    const subnetProtectionEnabled = body?.subnetProtectionEnabled !== false;
    const autoBanEnabled = body?.autoBanEnabled !== false;
    const underConstructionEnabled = body?.underConstructionEnabled === true;
    const underConstructionTitle = String(body?.underConstructionTitle || "Under Construction").trim() || "Under Construction";
    const underConstructionMessage = String(body?.underConstructionMessage || "This website is currently under construction. Please check back soon.").trim() || "This website is currently under construction. Please check back soon.";
    const announcementEnabled = body?.announcementEnabled === true;
    const announcementMessage = String(body?.announcementMessage || "").trim();
    const hideNavigationEnabled = body?.hideNavigationEnabled === true;
    const arcadeLinkEnabled = typeof body?.arcadeLinkEnabled === "boolean" ? body.arcadeLinkEnabled : currentSettings.arcade_link_enabled;
    const arcadeDemoPin = Object.hasOwn(body || {}, "arcadeDemoPin") ? body.arcadeDemoPin : currentSettings.arcade_demo_pin;
    await upsertSetting(env2, "guestbook_locked", guestbookLocked ? "1" : "0");
    await upsertSetting(env2, "guestbook_lock_message", guestbookLockMessage);
    await upsertSetting(env2, "cooldown_enabled", cooldownEnabled ? "1" : "0");
    await upsertSetting(env2, "cooldown_minutes", String(cooldownMinutes));
    await upsertSetting(env2, "subnet_protection_enabled", subnetProtectionEnabled ? "1" : "0");
    await upsertSetting(env2, "auto_ban_enabled", autoBanEnabled ? "1" : "0");
    await upsertSetting(env2, "under_construction_enabled", underConstructionEnabled ? "1" : "0");
    await upsertSetting(env2, "under_construction_title", underConstructionTitle);
    await upsertSetting(env2, "under_construction_message", underConstructionMessage);
    await upsertSetting(env2, "announcement_enabled", announcementEnabled ? "1" : "0");
    await upsertSetting(env2, "announcement_message", announcementMessage);
    await upsertSetting(env2, "hide_navigation_enabled", hideNavigationEnabled ? "1" : "0");
    await upsertSetting(env2, "arcade_link_enabled", arcadeLinkEnabled ? "1" : "0");
    await upsertSetting(env2, "arcade_demo_pin", arcadeDemoPin);
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      "admin_save_settings",
      "admin",
      "panel",
      "site_settings",
      `locked=${guestbookLocked};cooldown=${cooldownEnabled}:${cooldownMinutes};subnet=${subnetProtectionEnabled};autoban=${autoBanEnabled};arcadeLink=${arcadeLinkEnabled}`,
      "ok"
    ).run();
    return new Response(JSON.stringify({
      message: "Settings saved.",
      guestbook_locked: guestbookLocked,
      guestbook_lock_message: guestbookLockMessage,
      cooldown_enabled: cooldownEnabled,
      cooldown_minutes: cooldownMinutes,
      subnet_protection_enabled: subnetProtectionEnabled,
      auto_ban_enabled: autoBanEnabled,
      under_construction_enabled: underConstructionEnabled,
      under_construction_title: underConstructionTitle,
      under_construction_message: underConstructionMessage,
      announcement_enabled: announcementEnabled,
      announcement_message: announcementMessage,
      hide_navigation_enabled: hideNavigationEnabled,
      arcade_link_enabled: arcadeLinkEnabled,
      arcade_demo_pin: arcadeDemoPin
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var DEFAULT_ARCADE_CATALOG = [
  { id: "reaction", title: "Reaction Test", description: "Red waits 2.0\u20136.0s in 0.1s steps. Click, tap, or hit Space the instant it turns green.", icon: "\u26A1", type: "builtin", enabled: true },
  { id: "space-tap", title: "Space Tap Test", description: "Spam the Spacebar as fast as you can. Save solo stats or challenge a friend 1v1.", icon: "\u2328\uFE0F", type: "builtin", enabled: true },
  { id: "click-speed", title: "Click Speed Test", description: "Click as fast as possible before time runs out. Solo stats or 1v1 duel.", icon: "\u{1F5B1}\uFE0F", type: "builtin", enabled: true },
  { id: "cup-hide", title: "Cup Hide", description: "Hide under a cup and guess where rivals are hiding. 1vBot, 1v1 (3 cups), or 2v2 (5 cups).", icon: "\u{1F964}", type: "builtin", enabled: true },
  { id: "guess", title: "Lucky Number", description: "The computer picked a number. It is not going to help.", icon: "\u{1F522}", type: "builtin", enabled: true },
  { id: "tic-tac-toe", title: "Tic-tac-toe", description: "Bring a friend, or take your chances against the house bot.", icon: "\u2B55", type: "builtin", enabled: true },
  { id: "coinflip", title: "Coin Flip", description: "Call heads or tails against a bot or a friend. Set the score and flip.", icon: "\u{1FA99}", type: "builtin", enabled: true },
  { id: "territory", title: "Territory Loop", description: "Leave the nest, draw a loop, and try not to eat your own trail.", icon: "\u{1F7E9}", type: "builtin", enabled: true },
  { id: "runner", title: "Endless Lane Dodge", description: "Bad traffic, one questionable driver, and never a completely blocked wall.", icon: "\u{1F3C3}", type: "builtin", enabled: true },
  { id: "snake", title: "Snake", description: "Eat the dots, grow forever, and do not meet your own tail.", icon: "\u{1F40D}", type: "builtin", enabled: true },
  { id: "tetris", title: "Tetris", description: "Stack shapes until gravity files a complaint.", icon: "\u{1F9F1}", type: "builtin", enabled: true },
  { id: "space", title: "Star Scrapper", description: "Three lives, alien return fire, and bigger bounties for tougher ships.", icon: "\u{1F680}", type: "builtin", enabled: true },
  { id: "pulse-runner", title: "Vector Rush", description: "Eight original levels. Jump, fly, flip gravity, and ride the beat.", icon: "\u{1F4A0}", type: "builtin", enabled: true },
  { id: "voxel-shooter", title: "Blockout Arena", description: "A blocky online arena shooter. Build a squad or battle everyone.", icon: "\u{1F9CA}", type: "builtin", enabled: true },
  { id: "stickman-hook", title: "Stickman Hook", description: "Swing through a physics playground hosted by an external game site.", icon: "\u{1FA9D}", type: "embed", source: "https://math.geet.in.net/get/stickman-hook/game.html", enabled: true },
  { id: "basket-random", title: "Basket Random", description: "A bouncy basketball game hosted by the game provider.", icon: "\u{1F3C0}", type: "embed", source: "https://mathlibassets.calcmath.net/embed/airport-tycoon/index.html", enabled: true },
  { id: "drive-mad", title: "Drive Mad", description: "Try to get the car across each obstacle-filled course.", icon: "\u{1F699}", type: "embed", source: "https://math.geet.in.net/get/drive-mad/game.html", enabled: true },
  { id: "iron-snout", title: "Iron Snout", description: "Fight off waves of enemies in this fast-paced brawler.", icon: "\u{1F437}", type: "embed", source: "https://math.geet.in.net/get/iron-snout/game.html", enabled: true },
  { id: "chat", title: "After-hours chat", description: "Find a public room or make a private hangout with friends.", icon: "\u{1F4AC}", type: "chat", enabled: true }
];
var MAX_ARCADE_INLINE_HTML_BYTES = 64 * 1024;
var ARCADE_INLINE_HTML_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "media-src data: blob:",
  "font-src data:",
  "connect-src 'none'",
  "frame-src 'none'",
  "child-src 'none'",
  "worker-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "navigate-to 'none'"
].join("; ");
function isValidArcadeHtmlDocument(value) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= MAX_ARCADE_INLINE_HTML_BYTES && new TextEncoder().encode(value).byteLength <= MAX_ARCADE_INLINE_HTML_BYTES;
}
__name(isValidArcadeHtmlDocument, "isValidArcadeHtmlDocument");
__name2(isValidArcadeHtmlDocument, "isValidArcadeHtmlDocument");
var response = /* @__PURE__ */ __name2((body, status = 200) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store" }
}), "response");
var ensureSettingsTable2 = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTable");
var readD1Catalog = /* @__PURE__ */ __name2(async (env2) => {
  await ensureSettingsTable2(env2);
  const setting = await env2.DB.prepare(
    "SELECT value FROM site_settings WHERE key = 'arcade_catalog'"
  ).first();
  return setting?.value ? JSON.parse(setting.value) : null;
}, "readD1Catalog");
var writeD1Catalog = /* @__PURE__ */ __name2(async (env2, catalog) => {
  await ensureSettingsTable2(env2);
  await env2.DB.prepare(
    `INSERT INTO site_settings (key, value, updated_at)
     VALUES ('arcade_catalog', ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = CURRENT_TIMESTAMP`
  ).bind(JSON.stringify(catalog)).run();
}, "writeD1Catalog");
var readDirectoryCatalog = /* @__PURE__ */ __name2(async (directory) => {
  const response3 = await directory.fetch(new Request("https://directory/arcade/catalog"));
  if (!response3.ok) throw new Error("Could not read the Durable Object Arcade catalog.");
  return response3.json();
}, "readDirectoryCatalog");
var writeDirectoryCatalog = /* @__PURE__ */ __name2(async (directory, catalog, d1Migrated) => {
  const response3 = await directory.fetch(new Request("https://directory/arcade/catalog", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ catalog: catalog || [], d1Migrated })
  }));
  if (!response3.ok) throw new Error("Could not save the Durable Object Arcade catalog.");
  return response3.json();
}, "writeDirectoryCatalog");
var mergeCatalogs = /* @__PURE__ */ __name2((legacyCatalog, durableCatalog) => {
  if (!Array.isArray(legacyCatalog)) {
    return Array.isArray(durableCatalog) ? durableCatalog : null;
  }
  if (!Array.isArray(durableCatalog)) return legacyCatalog;
  const merged = new Map(legacyCatalog.map((game) => [game.id, game]));
  const defaults = new Map(DEFAULT_ARCADE_CATALOG.map((game) => [game.id, game]));
  for (const game of durableCatalog) {
    const existing = merged.get(game.id);
    const defaultGame = defaults.get(game.id);
    const hasOfflineEdits = defaultGame && (game.title !== defaultGame.title || game.description !== defaultGame.description || game.icon !== defaultGame.icon || game.enabled !== defaultGame.enabled || game.source !== defaultGame.source);
    if (!existing || game.custom || hasOfflineEdits) {
      merged.set(game.id, game);
    }
  }
  let builtInIndex = 0;
  let customSectionStarted = false;
  const durableOrderMatchesDefaults = durableCatalog.every((game) => {
    if (game.custom) {
      customSectionStarted = true;
      return true;
    }
    if (customSectionStarted || game.id !== DEFAULT_ARCADE_CATALOG[builtInIndex]?.id) return false;
    builtInIndex += 1;
    return true;
  }) && builtInIndex === DEFAULT_ARCADE_CATALOG.length;
  const orderSource = durableOrderMatchesDefaults ? [...legacyCatalog, ...durableCatalog] : [...durableCatalog, ...legacyCatalog];
  const ordered = [];
  const seen = /* @__PURE__ */ new Set();
  for (const game of orderSource) {
    if (merged.has(game.id) && !seen.has(game.id)) {
      ordered.push(merged.get(game.id));
      seen.add(game.id);
    }
  }
  for (const [id, game] of merged) {
    if (!seen.has(id)) ordered.push(game);
  }
  return ordered;
}, "mergeCatalogs");
var migrationWarning = "Arcade is using Durable Object storage. Existing D1 catalog data could not be imported yet and will be retried on a later load.";
var isValidHttpsUrl = /* @__PURE__ */ __name2((value) => {
  if (typeof value !== "string" || value.length > 500) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}, "isValidHttpsUrl");
var isValidHexColor = /* @__PURE__ */ __name2((value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value), "isValidHexColor");
var validateCatalog = /* @__PURE__ */ __name2((catalog) => {
  if (!Array.isArray(catalog) || catalog.length < DEFAULT_ARCADE_CATALOG.length) {
    return { error: "The catalog must include every built-in game." };
  }
  const defaults = new Map(DEFAULT_ARCADE_CATALOG.map((game) => [game.id, game]));
  const seen = /* @__PURE__ */ new Set();
  const normalized = [];
  for (const game of catalog) {
    if (!game || typeof game.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(game.id) || seen.has(game.id)) {
      return { error: "Every catalog entry needs a unique valid ID." };
    }
    const isCustom = game.id.startsWith("custom-");
    const defaultGame = defaults.get(game.id);
    if (!defaultGame && !isCustom || defaultGame && game.type !== defaultGame.type) {
      return { error: `The catalog entry "${game.id}" is not supported.` };
    }
    const title2 = typeof game.title === "string" ? game.title.trim() : "";
    const description = typeof game.description === "string" ? game.description.trim() : "";
    const icon = typeof game.icon === "string" ? game.icon.trim() : "";
    if (!title2 || title2.length > 60 || description.length > 240 || !icon || icon.length > 12 || typeof game.enabled !== "boolean") {
      return { error: "Titles, descriptions, icons, and enabled states must be valid." };
    }
    if (game.type === "embed" && !isValidHttpsUrl(game.source)) {
      return { error: `The source URL for "${title2}" must be a valid HTTPS URL.` };
    }
    if (game.type === "html" && (!isCustom || !isValidArcadeHtmlDocument(game.html))) {
      return { error: `Inline HTML for "${title2}" must be valid and no larger than 64 KiB.` };
    }
    if (isCustom && (!["embed", "html"].includes(game.type) || game.custom !== true)) {
      return { error: "Custom games must be marked as embedded or inline HTML games." };
    }
    if (game.color !== void 0 && (!isCustom || !isValidHexColor(game.color))) {
      return { error: "Custom game colors must be six-digit hexadecimal colors." };
    }
    normalized.push({
      id: game.id,
      title: title2,
      description,
      icon,
      type: game.type,
      enabled: game.enabled,
      ...game.type === "embed" ? { source: game.source.trim() } : {},
      ...game.type === "html" ? { html: game.html.trim() } : {},
      ...isCustom ? { custom: true } : {},
      ...isCustom && game.color ? { color: game.color.toLowerCase() } : {}
    });
    seen.add(game.id);
  }
  if (DEFAULT_ARCADE_CATALOG.some((game) => !seen.has(game.id))) {
    return { error: "The catalog cannot remove built-in games; disable them instead." };
  }
  return { catalog: normalized };
}, "validateCatalog");
async function onRequestGet4({ env: env2 }) {
  try {
    const directory = getArcadeDirectory(env2);
    if (!directory) return response({ catalog: await readD1Catalog(env2) });
    const state = await readDirectoryCatalog(directory);
    if (state.d1Migrated) {
      return response({ catalog: state.catalog });
    }
    let legacyCatalog;
    try {
      legacyCatalog = await readD1Catalog(env2);
    } catch (error3) {
      console.warn("Arcade catalog D1 import is deferred:", error3);
      return response({
        catalog: state.catalog,
        degraded: true,
        warning: migrationWarning
      });
    }
    const catalog = mergeCatalogs(legacyCatalog, state.catalog);
    await writeDirectoryCatalog(directory, catalog, true);
    return response({ catalog });
  } catch (error3) {
    console.error("Could not load the Arcade catalog:", error3);
    return response({ error: "Could not load the Arcade catalog." }, 500);
  }
}
__name(onRequestGet4, "onRequestGet4");
__name2(onRequestGet4, "onRequestGet");
async function onRequestPost2({ request, env: env2 }) {
  try {
    const unauthorized = await requireAdminAuth(request, env2);
    if (unauthorized) return unauthorized;
    let body;
    try {
      body = await request.json();
    } catch {
      return response({ error: "Send a valid JSON request." }, 400);
    }
    const validated = validateCatalog(body?.catalog);
    if (validated.error) return response({ error: validated.error }, 400);
    const directory = getArcadeDirectory(env2);
    if (!directory) {
      await writeD1Catalog(env2, validated.catalog);
      return response({ catalog: validated.catalog });
    }
    const state = await readDirectoryCatalog(directory);
    let catalog = validated.catalog;
    let d1Migrated = state.d1Migrated;
    let degraded = false;
    if (!d1Migrated) {
      try {
        catalog = mergeCatalogs(await readD1Catalog(env2), catalog);
        d1Migrated = true;
      } catch (error3) {
        console.warn("Arcade catalog D1 import is deferred while saving:", error3);
        degraded = true;
      }
    }
    if (validateCatalog(catalog).error) {
      return response({
        error: "The imported catalog contains invalid entries. Review it in the admin catalog and save again.",
        catalog
      }, 409);
    }
    await writeDirectoryCatalog(directory, catalog, d1Migrated);
    return response({
      catalog,
      ...degraded ? { degraded: true, warning: migrationWarning } : {}
    });
  } catch (error3) {
    console.error("Could not save the Arcade catalog:", error3);
    return response({ error: "Could not save the Arcade catalog." }, 500);
  }
}
__name(onRequestPost2, "onRequestPost2");
__name2(onRequestPost2, "onRequestPost");
async function callDirectory(directory, action, body) {
  return directory.fetch(new Request(`https://directory/chat/admin/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }));
}
__name(callDirectory, "callDirectory");
__name2(callDirectory, "callDirectory");
async function onRequestGet5({ request, env: env2 }) {
  const directory = getArcadeDirectory(env2);
  if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
  if (await isPrimaryAdminAuthorized(request, env2)) {
    return callDirectory(directory, "site-status", { siteAdmin: true });
  }
  const { profile: profile3, error: error3 } = await resolveArcadeChatProfile(request, env2);
  if (error3) return error3;
  if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
    return directory.fetch(new Request(
      `https://directory/chat/admin/ws?profileId=${encodeURIComponent(profile3.id)}&username=${encodeURIComponent(profile3.username)}`,
      { headers: { Upgrade: "websocket" } }
    ));
  }
  return callDirectory(directory, "status", { profileId: profile3.id });
}
__name(onRequestGet5, "onRequestGet5");
__name2(onRequestGet5, "onRequestGet");
async function onRequestPost3({ request, env: env2 }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Send a valid JSON request." }, 400);
  }
  if (["site-invite", "site-revoke"].includes(body?.action)) {
    const unauthorized = await requirePrimaryAdminAuth(request, env2);
    if (unauthorized) return unauthorized;
    if (body.action === "site-revoke" && typeof body.targetProfileId !== "string") {
      return jsonResponse({ error: "Choose a valid chat administrator to remove." }, 400);
    }
    const directory2 = getArcadeDirectory(env2);
    if (!directory2) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
    return callDirectory(directory2, body.action, {
      siteAdmin: true,
      targetProfileId: body.targetProfileId
    });
  }
  const { profile: profile3, error: error3 } = await resolveArcadeChatProfile(request, env2);
  if (error3) return error3;
  const directory = getArcadeDirectory(env2);
  if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
  if (body?.action === "bootstrap") {
    const unauthorized = await requirePrimaryAdminAuth(request, env2);
    if (unauthorized) return unauthorized;
    return callDirectory(directory, "bootstrap", {
      profileId: profile3.id,
      username: profile3.username
    });
  }
  if (body?.action === "invite") {
    return callDirectory(directory, "invite", {
      profileId: profile3.id,
      username: profile3.username
    });
  }
  if (body?.action === "redeem" && typeof body.code === "string") {
    return callDirectory(directory, "redeem", {
      profileId: profile3.id,
      username: profile3.username,
      code: body.code
    });
  }
  if (body?.action === "revoke" && typeof body.targetProfileId === "string") {
    return callDirectory(directory, "revoke", {
      profileId: profile3.id,
      username: profile3.username,
      targetProfileId: body.targetProfileId
    });
  }
  if (body?.action === "global-unban" && typeof body.targetProfileId === "string") {
    return callDirectory(directory, "global-unban", {
      profileId: profile3.id,
      username: profile3.username,
      targetProfileId: body.targetProfileId
    });
  }
  if (["global-ghost-ban", "global-ghost-unban"].includes(body?.action) && typeof body.targetProfileId === "string") {
    return callDirectory(directory, body.action, {
      profileId: profile3.id,
      username: profile3.username,
      targetProfileId: body.targetProfileId,
      targetUsername: typeof body.targetUsername === "string" ? body.targetUsername : ""
    });
  }
  if (body?.action === "dismiss-alert") {
    return callDirectory(directory, "dismiss", {
      profileId: profile3.id,
      username: profile3.username,
      alertId: typeof body.alertId === "string" ? body.alertId : ""
    });
  }
  if (body?.action === "call-admin") {
    return callDirectory(directory, "call", {
      profileId: profile3.id,
      username: profile3.username,
      roomCode: typeof body.roomCode === "string" ? body.roomCode : "",
      roomName: typeof body.roomName === "string" ? body.roomName : "",
      source: typeof body.source === "string" ? body.source : "arcade",
      reason: typeof body.reason === "string" ? body.reason : ""
    });
  }
  return jsonResponse({ error: "Choose a supported chat admin action." }, 400);
}
__name(onRequestPost3, "onRequestPost3");
__name2(onRequestPost3, "onRequestPost");
async function callDirectory2(directory, method, body) {
  const response3 = await directory.fetch(new Request("https://directory/arcade/pin-bypass", {
    method,
    ...body ? {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    } : {}
  }));
  return jsonResponse(await response3.json(), response3.status);
}
__name(callDirectory2, "callDirectory2");
__name2(callDirectory2, "callDirectory");
async function onRequestGet6({ env: env2 }) {
  const directory = getArcadeDirectory(env2);
  if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
  return callDirectory2(directory, "GET");
}
__name(onRequestGet6, "onRequestGet6");
__name2(onRequestGet6, "onRequestGet");
async function onRequestPost4({ request, env: env2 }) {
  const unauthorized = await requireAdminAuth(request, env2);
  if (unauthorized) return unauthorized;
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Send a valid JSON request." }, 400);
  }
  if (typeof body?.disabled !== "boolean") {
    return jsonResponse({ error: "Choose whether the Arcade PIN should be disabled." }, 400);
  }
  const directory = getArcadeDirectory(env2);
  if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
  return callDirectory2(directory, "POST", { disabled: body.disabled });
}
__name(onRequestPost4, "onRequestPost4");
__name2(onRequestPost4, "onRequestPost");
var normalizeAsn = /* @__PURE__ */ __name2((input) => {
  const cleaned = String(input || "").trim().toUpperCase().replace(/^AS/, "");
  if (!cleaned) return null;
  const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
  const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
  if (!/^\d{1,10}$/.test(normalizedDigits)) return null;
  return `AS${normalizedDigits}`;
}, "normalizeAsn");
var onRequestPost5 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: cols } = await env2.DB.prepare("PRAGMA table_info(banned_asns)").run();
    const colNames = new Set((cols || []).map((col) => col.name));
    if (!colNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!colNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    const payload = await request.json();
    const { asn, reason, durationValue, durationUnit, banType } = payload || {};
    const normalizedAsn = normalizeAsn(asn);
    const finalBanType = banType === "shadow" ? "shadow" : "full";
    if (!normalizedAsn) {
      return new Response(JSON.stringify({ error: "Valid ASN is required (example: AS13335)" }), { status: 400 });
    }
    const parsedDurationValue = Number(durationValue);
    const validUnits = ["minutes", "hours", "days", "weeks", "permanent"];
    const unit = validUnits.includes(durationUnit) ? durationUnit : "days";
    if (unit !== "permanent" && (!Number.isFinite(parsedDurationValue) || parsedDurationValue <= 0)) {
      return new Response(JSON.stringify({ error: "A valid duration is required" }), { status: 400 });
    }
    let expiresAt = null;
    if (unit !== "permanent") {
      const multipliers = {
        minutes: 60 * 1e3,
        hours: 60 * 60 * 1e3,
        days: 24 * 60 * 60 * 1e3,
        weeks: 7 * 24 * 60 * 60 * 1e3
      };
      const expires = new Date(Date.now() + parsedDurationValue * multipliers[unit]);
      expiresAt = expires.toISOString().slice(0, 19).replace("T", " ");
    }
    const finalReason = (String(reason || "Banned ASN from Admin panel").trim() || "Banned ASN from Admin panel").slice(0, 220);
    const { success } = await env2.DB.prepare(
      `INSERT INTO banned_asns (asn, reason, expires_at, ban_type)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(asn) DO UPDATE SET
         reason = excluded.reason,
         expires_at = excluded.expires_at,
         ban_type = excluded.ban_type,
         created_at = CURRENT_TIMESTAMP`
    ).bind(normalizedAsn, finalReason, expiresAt, finalBanType).run();
    if (!success) {
      throw new Error("Failed to ban ASN");
    }
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_ban_asn", "admin", "panel", normalizedAsn, `${finalReason};type=${finalBanType}`, "ok").run();
    return new Response(JSON.stringify({
      message: `ASN ${normalizedAsn} ${finalBanType === "shadow" ? "shadow banned" : "fully banned"} successfully`,
      ban: {
        asn: normalizedAsn,
        reason: finalReason,
        expires_at: expiresAt,
        ban_type: finalBanType
      }
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}, "onRequestPost");
var isValidIPv4 = /* @__PURE__ */ __name2((ip) => {
  const parts = String(ip || "").trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}, "isValidIPv4");
var isValidIPv6 = /* @__PURE__ */ __name2((ip) => {
  const value = String(ip || "").trim();
  if (!value.includes(":")) return false;
  if (!/^[0-9a-fA-F:]+$/.test(value)) return false;
  const pieces = value.split(":");
  if (pieces.length < 3 || pieces.length > 8) return false;
  return true;
}, "isValidIPv6");
var isValidIpAddress = /* @__PURE__ */ __name2((ip) => isValidIPv4(ip) || isValidIPv6(ip), "isValidIpAddress");
var onRequestPost6 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env2.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    const payload = await request.json();
    const { ip, reason, durationValue, durationUnit, banType } = payload || {};
    if (!ip) {
      return new Response(JSON.stringify({ error: "IP address is required" }), { status: 400 });
    }
    const normalizedIp = String(ip).trim();
    if (!normalizedIp) {
      return new Response(JSON.stringify({ error: "IP address is required" }), { status: 400 });
    }
    if (!isValidIpAddress(normalizedIp)) {
      return new Response(JSON.stringify({ error: "Invalid IP address format" }), { status: 400 });
    }
    const parsedDurationValue = Number(durationValue);
    const validUnits = ["minutes", "hours", "days", "weeks", "permanent"];
    const unit = validUnits.includes(durationUnit) ? durationUnit : "days";
    const finalBanType = banType === "shadow" ? "shadow" : "full";
    if (unit !== "permanent" && (!Number.isFinite(parsedDurationValue) || parsedDurationValue <= 0)) {
      return new Response(JSON.stringify({ error: "A valid duration is required" }), { status: 400 });
    }
    const now = /* @__PURE__ */ new Date();
    let expiresAt = null;
    if (unit !== "permanent") {
      const multipliers = {
        minutes: 60 * 1e3,
        hours: 60 * 60 * 1e3,
        days: 24 * 60 * 60 * 1e3,
        weeks: 7 * 24 * 60 * 60 * 1e3
      };
      const expires = new Date(now.getTime() + parsedDurationValue * multipliers[unit]);
      expiresAt = expires.toISOString().slice(0, 19).replace("T", " ");
    }
    const finalReason = (String(reason || "Banned from Admin panel").trim() || "Banned from Admin panel").slice(0, 220);
    const { success } = await env2.DB.prepare(
      `INSERT INTO banned_ips (ip_address, reason, expires_at, ban_type)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         reason = excluded.reason,
         expires_at = excluded.expires_at,
         ban_type = excluded.ban_type,
         created_at = CURRENT_TIMESTAMP`
    ).bind(normalizedIp, finalReason, expiresAt, finalBanType).run();
    if (success) {
      await env2.DB.prepare(
        `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind("admin_ban_ip", "admin", "panel", normalizedIp, `${finalReason};type=${finalBanType}`, "ok").run();
      return new Response(JSON.stringify({
        message: `IP ${normalizedIp} ${finalBanType === "shadow" ? "shadow banned" : "fully banned"} successfully`,
        ban: {
          ip: normalizedIp,
          reason: finalReason,
          expires_at: expiresAt,
          ban_type: finalBanType
        }
      }), { status: 200 });
    } else {
      throw new Error("Failed to ban IP");
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}, "onRequestPost");
var ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
function generateRoomCode() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(randomBytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join("");
}
__name(generateRoomCode, "generateRoomCode");
__name2(generateRoomCode, "generateRoomCode");
function getChatRoomStub(env2, code) {
  if (!env2.CHAT_ROOMS) return null;
  return env2.CHAT_ROOMS.get(env2.CHAT_ROOMS.idFromName(code));
}
__name(getChatRoomStub, "getChatRoomStub");
__name2(getChatRoomStub, "getChatRoomStub");
async function onRequestGet7({ request, env: env2 }) {
  const url = new URL(request.url);
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    if (url.searchParams.get("rooms") !== "public") {
      return jsonResponse({ error: "Choose a supported chat request." }, 400);
    }
    const directory = getArcadeDirectory(env2);
    if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
    return directory.fetch(new Request("https://directory/chat/rooms"));
  }
  const code = url.searchParams.get("code")?.trim().toUpperCase() || "";
  if (!ROOM_CODE_PATTERN.test(code)) {
    return jsonResponse({ error: "Enter the seven-character chat room code." }, 400);
  }
  const { profile: profile3, error: error3 } = await resolveArcadeChatProfile(request, env2);
  if (error3) return error3;
  const room = getChatRoomStub(env2, code);
  if (!room) return jsonResponse({ error: "The chat room service is not configured." }, 503);
  const roomRequest = new Request(
    `https://chat-room/ws?profileId=${encodeURIComponent(profile3.id)}&username=${encodeURIComponent(profile3.username)}`,
    { headers: { Upgrade: "websocket" } }
  );
  return room.fetch(roomRequest);
}
__name(onRequestGet7, "onRequestGet7");
__name2(onRequestGet7, "onRequestGet");
async function onRequestPost7({ request, env: env2 }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Send a valid JSON request." }, 400);
  }
  const { profile: profile3, error: error3 } = await resolveArcadeChatProfile(request, env2);
  if (error3) return error3;
  if (body?.action === "kick") {
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!ROOM_CODE_PATTERN.test(code) || !/^[0-9a-f-]{36}$/i.test(body.targetProfileId || "")) {
      return jsonResponse({ error: "Choose a valid room and member." }, 400);
    }
    const room = getChatRoomStub(env2, code);
    if (!room) return jsonResponse({ error: "The chat room service is not configured." }, 503);
    const response3 = await room.fetch(new Request("https://chat-room/kick", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actorProfileId: profile3.id,
        targetProfileId: body.targetProfileId
      })
    }));
    return response3;
  }
  if (body?.action === "join") {
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse({ error: "Enter the seven-character chat room code." }, 400);
    }
    const directory = getArcadeDirectory(env2);
    if (!directory) return jsonResponse({ error: "The arcade directory is not configured." }, 503);
    const response3 = await directory.fetch(
      new Request(`https://directory/chat/room?code=${encodeURIComponent(code)}`)
    );
    if (!response3.ok) return response3;
    const result = await response3.json();
    if (!result.room || typeof result.room !== "object") {
      return jsonResponse({ error: "The chat room directory returned invalid room data." }, 502);
    }
    const { code: roomCode, name: name2, owner, visibility: visibility2, createdAt, expiresAt } = result.room;
    return jsonResponse({ room: { code: roomCode, name: name2, owner, visibility: visibility2, createdAt, expiresAt } });
  }
  if (body?.action !== "create") {
    return jsonResponse({ error: "Choose create or kick." }, 400);
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const visibility = body.visibility || "public";
  if (name.length < 2 || name.length > 32) {
    return jsonResponse({ error: "Room names must be between 2 and 32 characters." }, 400);
  }
  if (!["public", "private"].includes(visibility)) {
    return jsonResponse({ error: "Choose a public or private room." }, 400);
  }
  if (!env2.CHAT_ROOMS) return jsonResponse({ error: "The chat room service is not configured." }, 503);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = generateRoomCode();
    const room = getChatRoomStub(env2, code);
    const response3 = await room.fetch(new Request("https://chat-room/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        name,
        visibility,
        ownerId: profile3.id,
        owner: profile3.username
      })
    }));
    if (response3.status === 409) continue;
    const result = await response3.json();
    if (!response3.ok) return jsonResponse(result, response3.status);
    return jsonResponse(result, 201);
  }
  return jsonResponse({ error: "Could not create a room code. Please try again." }, 503);
}
__name(onRequestPost7, "onRequestPost7");
__name2(onRequestPost7, "onRequestPost");
var onRequestGet8 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env2.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: asnCols } = await env2.DB.prepare("PRAGMA table_info(banned_asns)").run();
    const asnColumnNames = new Set((asnCols || []).map((col) => col.name));
    if (!asnColumnNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!asnColumnNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const ip = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
    const rawAsn = String(request.cf?.asn || "").trim().toUpperCase().replace(/^AS/, "");
    const decimalMatch = rawAsn.match(/^(\d+)\.0+$/);
    const normalizedDigits = decimalMatch ? decimalMatch[1] : rawAsn;
    const asn = /^\d{1,10}$/.test(normalizedDigits) ? `AS${normalizedDigits}` : "";
    await env2.DB.prepare(
      "DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    await env2.DB.prepare(
      "DELETE FROM banned_asns WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results } = await env2.DB.prepare(
      `SELECT ip_address, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_ips
       WHERE ip_address = ?
       AND COALESCE(ban_type, 'full') = 'full'
       AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
       LIMIT 1`
    ).bind(ip).run();
    if (results && results.length > 0) {
      const ban = results[0];
      return new Response(JSON.stringify({
        banned: true,
        ip: ban.ip_address,
        reason: ban.reason || "You are banned.",
        expires_at: ban.expires_at,
        created_at: ban.created_at,
        ban_type: ban.ban_type || "full"
      }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (asn) {
      const asnDigitsOnly = asn.slice(2);
      const { results: asnResults } = await env2.DB.prepare(
        `SELECT asn, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
         FROM banned_asns
         WHERE asn IN (?, ?)
         AND COALESCE(ban_type, 'full') = 'full'
         AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
         LIMIT 1`
      ).bind(asn, asnDigitsOnly).run();
      if (asnResults && asnResults.length > 0) {
        const ban = asnResults[0];
        return new Response(JSON.stringify({
          banned: true,
          asn: ban.asn,
          reason: ban.reason || "Your network provider is banned.",
          expires_at: ban.expires_at,
          created_at: ban.created_at,
          ban_type: ban.ban_type || "full"
        }), {
          status: 403,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
    return new Response(JSON.stringify({ banned: false }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var ensureNamesTableSchema = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureNamesTableSchema");
var onRequestPost8 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await ensureNamesTableSchema(env2);
    const { success } = await env2.DB.prepare("DELETE FROM names").run();
    if (!success) {
      throw new Error("Failed to delete all names");
    }
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_delete_all_names", "admin", "panel", "names", "truncate_names_table", "ok").run();
    return new Response(JSON.stringify({ message: "All guestbook names deleted." }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var onRequestDelete = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    if (!id) {
      return new Response(JSON.stringify({ error: "ID is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success } = await env2.DB.prepare(
      "DELETE FROM names WHERE id = ?"
    ).bind(id).run();
    if (success) {
      await env2.DB.prepare(
        `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind("admin_delete_name", "admin", "panel", String(id), "delete_single_entry", "ok").run();
      return new Response(JSON.stringify({ message: "Name deleted successfully" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    } else {
      throw new Error("Failed to delete");
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestDelete");
var ensureNamesTableSchema2 = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  const { results } = await env2.DB.prepare("PRAGMA table_info(names)").run();
  const existingColumns = new Set((results || []).map((col) => col.name));
  if (!existingColumns.has("ip_address")) {
    await env2.DB.prepare("ALTER TABLE names ADD COLUMN ip_address TEXT").run();
  }
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureNamesTableSchema");
var onRequestPost9 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await ensureNamesTableSchema2(env2);
    const { ip } = await request.json();
    const normalizedIp = String(ip || "").trim();
    if (!normalizedIp) {
      return new Response(JSON.stringify({ error: "IP address is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success, meta } = await env2.DB.prepare("DELETE FROM names WHERE ip_address = ?").bind(normalizedIp).run();
    if (!success) {
      throw new Error("Failed to delete names for this IP");
    }
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_delete_names_by_ip", "admin", "panel", normalizedIp, `deleted=${meta?.changes ?? 0}`, "ok").run();
    return new Response(JSON.stringify({
      message: `Deleted entries for ${normalizedIp}`,
      deleted: meta?.changes ?? 0
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var onRequestGet9 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: cols } = await env2.DB.prepare("PRAGMA table_info(banned_asns)").run();
    const colNames = new Set((cols || []).map((col) => col.name));
    if (!colNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!colNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await env2.DB.prepare(
      "DELETE FROM banned_asns WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results } = await env2.DB.prepare(
      `SELECT id, asn, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_asns
       WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')
       ORDER BY created_at DESC`
    ).run();
    return new Response(JSON.stringify(results || []), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var onRequestGet10 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env2.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    await env2.DB.prepare(
      "DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results } = await env2.DB.prepare(
      `SELECT id, ip_address, reason, expires_at, created_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_ips
       WHERE expires_at IS NULL OR datetime(expires_at) > datetime('now')
       ORDER BY created_at DESC`
    ).run();
    return new Response(JSON.stringify(results || []), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var onRequestGet11 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS names (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        ip_address TEXT,
        country TEXT,
        city TEXT,
        user_agent TEXT,
        asn TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: nameColumns } = await env2.DB.prepare("PRAGMA table_info(names)").run();
    const existingColumns = new Set((nameColumns || []).map((col) => col.name));
    const missingColumns = [
      ["ip_address", "TEXT"],
      ["country", "TEXT"],
      ["city", "TEXT"],
      ["user_agent", "TEXT"],
      ["asn", "TEXT"]
    ].filter(([columnName]) => !existingColumns.has(columnName));
    for (const [columnName, columnType] of missingColumns) {
      await env2.DB.prepare(`ALTER TABLE names ADD COLUMN ${columnName} ${columnType}`).run();
    }
    const isAdmin = await isAdminAuthorized(request, env2);
    const query = isAdmin ? "SELECT id, name, ip_address, country, city, user_agent, asn, created_at FROM names ORDER BY created_at DESC" : "SELECT id, name, created_at FROM names ORDER BY created_at DESC";
    const { results } = await env2.DB.prepare(query).run();
    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
function jsonResponse2(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse2, "jsonResponse2");
__name2(jsonResponse2, "jsonResponse");
async function onRequestGet12({ request, env: env2 }) {
  const game = new URL(request.url).searchParams.get("game") || "";
  if (!env2.ARCADE_DIRECTORY) {
    return jsonResponse2({ error: "The leaderboard service is not configured." }, 503);
  }
  const response3 = await env2.ARCADE_DIRECTORY.get(env2.ARCADE_DIRECTORY.idFromName("arcade-directory")).fetch(new Request(`https://directory/leaderboard?game=${encodeURIComponent(game)}`));
  const body = await response3.json();
  return jsonResponse2(body, response3.status);
}
__name(onRequestGet12, "onRequestGet12");
__name2(onRequestGet12, "onRequestGet");
var ROOM_CODE_ALPHABET2 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var ROOM_CODE_PATTERN2 = /^[A-HJ-NP-Z2-9]{7}$/;
var ARCADE_GAMES = /* @__PURE__ */ new Set([
  "territory",
  "snake",
  "tetris",
  "space",
  "runner",
  "pulse",
  "voxel-shooter",
  "coinflip",
  "space-tap",
  "click-speed",
  "cup-hide"
]);
function jsonResponse3(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse3, "jsonResponse3");
__name2(jsonResponse3, "jsonResponse");
function generateRoomCode2() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(randomBytes, (byte) => ROOM_CODE_ALPHABET2[byte % ROOM_CODE_ALPHABET2.length]).join("");
}
__name(generateRoomCode2, "generateRoomCode2");
__name2(generateRoomCode2, "generateRoomCode");
function getRoomStub(env2, code, game) {
  const binding2 = game === "tictactoe" ? env2.TICTACTOE_ROOMS : env2.ARCADE_ROOMS;
  return binding2.get(binding2.idFromName(code));
}
__name(getRoomStub, "getRoomStub");
__name2(getRoomStub, "getRoomStub");
async function getProfile(request, env2) {
  if (!env2.ARCADE_DIRECTORY) {
    return { error: jsonResponse3({ error: "The arcade profile service is not configured." }, 503) };
  }
  const cookie = request.headers.get("Cookie") || "";
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) return { error: jsonResponse3({ error: "Choose a nickname or sign in before playing online." }, 401) };
  const directory = env2.ARCADE_DIRECTORY.get(
    env2.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
  const response3 = await directory.fetch(new Request("https://directory/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken: session })
  }));
  const result = await response3.json();
  if (!response3.ok) return { error: jsonResponse3(result, response3.status) };
  return { profile: result.user };
}
__name(getProfile, "getProfile");
__name2(getProfile, "getProfile");
async function onRequestPost10({ request, env: env2 }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse3({ error: "Send a valid JSON request." }, 400);
  }
  const game = body?.game || "tictactoe";
  if (game !== "tictactoe" && !ARCADE_GAMES.has(game)) {
    return jsonResponse3({ error: "Choose a supported multiplayer game." }, 400);
  }
  if (body?.action === "create") {
    const { error: error3, profile: profile3 } = await getProfile(request, env2);
    if (error3) return error3;
    const roomName = typeof body.roomName === "string" ? body.roomName.trim() : "";
    const visibility = body.visibility || "public";
    if (roomName.length < 2 || roomName.length > 32) {
      return jsonResponse3({ error: "Room names must be between 2 and 32 characters." }, 400);
    }
    if (!["public", "private"].includes(visibility)) {
      return jsonResponse3({ error: "Choose a public or private room." }, 400);
    }
    body.username = profile3.username;
    body.profileId = profile3.id;
    body.roomName = roomName;
    body.visibility = visibility;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateRoomCode2();
      const roomBody = JSON.stringify({
        game,
        botCount: body.botCount,
        mapWidth: body.mapWidth,
        mapHeight: body.mapHeight,
        targetScore: body.targetScore,
        durationSec: body.durationSec,
        rounds: body.rounds,
        matchType: body.matchType,
        mode: body.mode,
        teamCount: body.teamCount,
        code,
        roomName: body.roomName,
        visibility: body.visibility,
        username: body.username,
        profileId: body.profileId
      });
      const roomResponse = await getRoomStub(env2, code, game).fetch(new Request("https://room/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: roomBody
      }));
      if (roomResponse.status === 409) continue;
      const room = await roomResponse.json();
      if (!roomResponse.ok) return jsonResponse3(room, roomResponse.status);
      return jsonResponse3({ ...room, code, game }, 201);
    }
    return jsonResponse3({ error: "Could not create an invite code. Please try again." }, 503);
  }
  if (body?.action === "join") {
    const result = await getProfile(request, env2);
    if (result.error) return result.error;
    const profile3 = result.profile;
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!ROOM_CODE_PATTERN2.test(code)) {
      return jsonResponse3({ error: "Enter the seven-character invite code." }, 400);
    }
    const roomResponse = await getRoomStub(env2, code, game).fetch(new Request("https://room/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        game,
        username: profile3?.username,
        profileId: profile3?.id
      })
    }));
    const room = await roomResponse.json();
    return jsonResponse3({ ...room, code }, roomResponse.status);
  }
  return jsonResponse3({ error: "Choose create or join to continue." }, 400);
}
__name(onRequestPost10, "onRequestPost10");
__name2(onRequestPost10, "onRequestPost");
async function onRequestGet13({ request, env: env2 }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code")?.trim().toUpperCase() || "";
  const token = url.searchParams.get("token") || "";
  const game = url.searchParams.get("game") || "tictactoe";
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return jsonResponse3({ error: "A WebSocket connection is required." }, 426);
  }
  if (!ROOM_CODE_PATTERN2.test(code) || !/^[0-9a-f-]{36}$/i.test(token) || game !== "tictactoe" && !ARCADE_GAMES.has(game)) {
    return jsonResponse3({ error: "The room code or player session is invalid." }, 400);
  }
  const roomRequest = new Request(`https://room/ws?token=${encodeURIComponent(token)}`, {
    headers: { Upgrade: "websocket" }
  });
  return getRoomStub(env2, code, game).fetch(roomRequest);
}
__name(onRequestGet13, "onRequestGet13");
__name2(onRequestGet13, "onRequestGet");
var ensurePhotographyTable = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(`
    CREATE TABLE IF NOT EXISTS photography (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      caption TEXT,
      image_data TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}, "ensurePhotographyTable");
var onRequestGet14 = /* @__PURE__ */ __name2(async ({ env: env2 }) => {
  await ensurePhotographyTable(env2);
  const { results } = await env2.DB.prepare(
    "SELECT id, title, caption, image_data AS imageData, mime_type AS mimeType, created_at AS createdAt FROM photography ORDER BY created_at DESC"
  ).run();
  return Response.json(results || []);
}, "onRequestGet");
var onRequestPost11 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  const unauthorizedResponse2 = await requireAdminAuth(request, env2);
  if (unauthorizedResponse2) return unauthorizedResponse2;
  await ensurePhotographyTable(env2);
  const body = await request.json().catch(() => null);
  if (!body?.imageData) {
    return Response.json({ error: "Image is required" }, { status: 400 });
  }
  const title2 = String(body.title || "").trim();
  const caption = String(body.caption || "").trim();
  const imageData = String(body.imageData);
  const mimeType = String(body.mimeType || "image/jpeg").trim() || "image/jpeg";
  if (!imageData.startsWith("data:image/")) {
    return Response.json({ error: "Image must be a data URL" }, { status: 400 });
  }
  await env2.DB.prepare(
    "INSERT INTO photography (title, caption, image_data, mime_type) VALUES (?, ?, ?, ?)"
  ).bind(title2 || "Untitled photo", caption, imageData, mimeType).run();
  return Response.json({ ok: true });
}, "onRequestPost");
function jsonResponse4(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers }
  });
}
__name(jsonResponse4, "jsonResponse4");
__name2(jsonResponse4, "jsonResponse");
function getSessionToken(request) {
  const cookie = request.headers.get("Cookie") || "";
  const match2 = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i);
  return match2?.[1] || "";
}
__name(getSessionToken, "getSessionToken");
__name2(getSessionToken, "getSessionToken");
function getDirectory(env2) {
  if (!env2.ARCADE_DIRECTORY) throw new Error("The arcade profile service is not configured.");
  return env2.ARCADE_DIRECTORY.get(env2.ARCADE_DIRECTORY.idFromName("arcade-directory"));
}
__name(getDirectory, "getDirectory");
__name2(getDirectory, "getDirectory");
function sessionCookie(token, request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `arcade_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 24 * 60 * 60}${secure}`;
}
__name(sessionCookie, "sessionCookie");
__name2(sessionCookie, "sessionCookie");
async function onRequestPost12({ request, env: env2 }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse4({ error: "Send a valid profile request." }, 400);
  }
  const action = body?.action;
  const routeByAction = {
    guest: "/guest",
    register: "/register",
    login: "/login",
    me: "/resolve",
    logout: "/logout"
  };
  const path = routeByAction[action];
  if (!path) return jsonResponse4({ error: "Choose guest, register, login, me, or logout." }, 400);
  const sessionToken = getSessionToken(request);
  const requestBody = action === "me" || action === "logout" ? { sessionToken } : body;
  let directoryResponse;
  try {
    directoryResponse = await getDirectory(env2).fetch(new Request(`https://directory${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody)
    }));
  } catch {
    return jsonResponse4({ error: "The profile service is temporarily unavailable." }, 503);
  }
  const result = await directoryResponse.json();
  if (action === "me" && directoryResponse.status === 401) {
    return jsonResponse4({ user: null }, 200, {
      "Set-Cookie": "arcade_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
    });
  }
  if (!directoryResponse.ok) return jsonResponse4(result, directoryResponse.status);
  const headers = {};
  if (typeof result.sessionToken === "string") {
    headers["Set-Cookie"] = sessionCookie(result.sessionToken, request);
    delete result.sessionToken;
  } else if (action === "logout") {
    headers["Set-Cookie"] = "arcade_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
  }
  return jsonResponse4(result, 200, headers);
}
__name(onRequestPost12, "onRequestPost12");
__name2(onRequestPost12, "onRequestPost");
function jsonResponse5(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse5, "jsonResponse5");
__name2(jsonResponse5, "jsonResponse");
async function onRequestGet15({ request, env: env2 }) {
  const game = new URL(request.url).searchParams.get("game");
  if (!env2.ARCADE_DIRECTORY) {
    return jsonResponse5({ error: "The arcade room directory is not configured." }, 503);
  }
  const query = game ? `?game=${encodeURIComponent(game)}` : "";
  const response3 = await env2.ARCADE_DIRECTORY.get(env2.ARCADE_DIRECTORY.idFromName("arcade-directory")).fetch(new Request(`https://directory/rooms${query}`));
  const body = await response3.json();
  return jsonResponse5(body, response3.status);
}
__name(onRequestGet15, "onRequestGet15");
__name2(onRequestGet15, "onRequestGet");
function jsonResponse6(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse6, "jsonResponse6");
__name2(jsonResponse6, "jsonResponse");
async function onRequestPost13({ request, env: env2 }) {
  const cookie = request.headers.get("Cookie") || "";
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) return jsonResponse6({ error: "Choose a nickname or sign in to save scores." }, 401);
  if (!env2.ARCADE_DIRECTORY) {
    return jsonResponse6({ error: "The leaderboard service is not configured." }, 503);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse6({ error: "Send a valid score report." }, 400);
  }
  const directory = env2.ARCADE_DIRECTORY.get(
    env2.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
  const profileResponse = await directory.fetch(new Request("https://directory/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionToken: session })
  }));
  const profileResult = await profileResponse.json();
  if (!profileResponse.ok) return jsonResponse6(profileResult, profileResponse.status);
  const response3 = await directory.fetch(new Request("https://directory/score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      game: body?.game,
      score: body?.score,
      profileId: profileResult.user.id,
      username: profileResult.user.username
    })
  }));
  return jsonResponse6(await response3.json(), response3.status);
}
__name(onRequestPost13, "onRequestPost13");
__name2(onRequestPost13, "onRequestPost");
var ensureSettingsTable3 = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTable");
var onRequestGet16 = /* @__PURE__ */ __name2(async ({ env: env2 }) => {
  try {
    await ensureSettingsTable3(env2);
    const { results } = await env2.DB.prepare(
      `SELECT key, value FROM site_settings WHERE key IN (
        'guestbook_locked',
        'guestbook_lock_message',
        'cooldown_enabled',
        'cooldown_minutes',
        'subnet_protection_enabled',
        'auto_ban_enabled',
        'under_construction_enabled',
        'under_construction_title',
        'under_construction_message',
        'announcement_enabled',
        'announcement_message',
        'hide_navigation_enabled',
        'arcade_link_enabled'
      )`
    ).run();
    const map = new Map((results || []).map((row) => [row.key, row.value]));
    const cooldownMinutesRaw = Number(map.get("cooldown_minutes"));
    const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
    return new Response(JSON.stringify({
      guestbookLocked: map.get("guestbook_locked") === "1",
      guestbookLockMessage: map.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
      cooldownEnabled: map.get("cooldown_enabled") !== "0",
      cooldownMinutes,
      subnetProtectionEnabled: map.get("subnet_protection_enabled") !== "0",
      autoBanEnabled: map.get("auto_ban_enabled") !== "0",
      underConstructionEnabled: map.get("under_construction_enabled") === "1",
      underConstructionTitle: map.get("under_construction_title") || "Under Construction",
      underConstructionMessage: map.get("under_construction_message") || "This website is currently under construction. Please check back soon.",
      announcementEnabled: map.get("announcement_enabled") === "1",
      announcementMessage: map.get("announcement_message") || "",
      hideNavigationEnabled: map.get("hide_navigation_enabled") === "1",
      arcadeLinkEnabled: map.get("arcade_link_enabled") === "1"
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestGet");
var badWords = [
  "abbo",
  "abo",
  "abortion",
  "abuse",
  "addict",
  "addicts",
  "adult",
  "africa",
  "african",
  "alla",
  "allah",
  "alligatorbait",
  "amateur",
  "american",
  "anal",
  "analannie",
  "analsex",
  "angie",
  "angry",
  "anus",
  "arab",
  "arabs",
  "areola",
  "argie",
  "aroused",
  "arse",
  "arsehole",
  "asian",
  "ass",
  "assassin",
  "assassinate",
  "assassination",
  "assault",
  "assbagger",
  "assblaster",
  "assclown",
  "asscowboy",
  "asses",
  "assfuck",
  "assfucker",
  "asshat",
  "asshole",
  "assholes",
  "asshore",
  "assjockey",
  "asskiss",
  "asskisser",
  "assklown",
  "asslick",
  "asslicker",
  "asslover",
  "assman",
  "assmonkey",
  "assmunch",
  "assmuncher",
  "asspacker",
  "asspirate",
  "asspuppies",
  "assranger",
  "asswhore",
  "asswipe",
  "athletesfoot",
  "attack",
  "australian",
  "babe",
  "babies",
  "backdoor",
  "backdoorman",
  "backseat",
  "badfuck",
  "balllicker",
  "balls",
  "ballsack",
  "banging",
  "baptist",
  "barelylegal",
  "barf",
  "barface",
  "barfface",
  "bast",
  "bastard",
  "bazongas",
  "bazooms",
  "beaner",
  "beast",
  "beastality",
  "beastial",
  "beastiality",
  "beatoff",
  "beat-off",
  "beatyourmeat",
  "beaver",
  "bestial",
  "bestiality",
  "bi",
  "biatch",
  "bible",
  "bicurious",
  "bigass",
  "bigbastard",
  "bigbutt",
  "bigger",
  "bisexual",
  "bi-sexual",
  "bitch",
  "bitcher",
  "bitches",
  "bitchez",
  "bitchin",
  "bitching",
  "bitchslap",
  "bitchy",
  "biteme",
  "black",
  "blackman",
  "blackout",
  "blacks",
  "blind",
  "blow",
  "blowjob",
  "boang",
  "bogan",
  "bohunk",
  "bollick",
  "bollock",
  "bomb",
  "bombers",
  "bombing",
  "bombs",
  "bomd",
  "bondage",
  "boner",
  "bong",
  "boob",
  "boobies",
  "boobs",
  "booby",
  "boody",
  "boom",
  "boong",
  "boonga",
  "boonie",
  "booty",
  "bootycall",
  "bountybar",
  "bra",
  "brea5t",
  "breast",
  "breastjob",
  "breastlover",
  "breastman",
  "brothel",
  "bugger",
  "buggered",
  "buggery",
  "bullcrap",
  "bulldike",
  "bulldyke",
  "bullshit",
  "bumblefuck",
  "bumfuck",
  "bunga",
  "bunghole",
  "buried",
  "burn",
  "butchbabes",
  "butchdike",
  "butchdyke",
  "butt",
  "buttbang",
  "butt-bang",
  "buttface",
  "buttfuck",
  "butt-fuck",
  "buttfucker",
  "butt-fucker",
  "buttfuckers",
  "butt-fuckers",
  "butthead",
  "buttman",
  "buttmunch",
  "buttmuncher",
  "buttpirate",
  "buttplug",
  "buttstain",
  "byatch",
  "cacker",
  "cameljockey",
  "cameltoe",
  "canadian",
  "cancer",
  "carpetmuncher",
  "carruth",
  "catholic",
  "catholics",
  "cemetery",
  "chav",
  "cherrypopper",
  "chickslick",
  "children's",
  "chin",
  "chinaman",
  "chinamen",
  "chinese",
  "chink",
  "chinky",
  "choad",
  "chode",
  "christ",
  "christian",
  "church",
  "cigarette",
  "cigs",
  "clamdigger",
  "clamdiver",
  "clit",
  "clitoris",
  "clogwog",
  "cocaine",
  "cock",
  "cockblock",
  "cockblocker",
  "cockcowboy",
  "cockfight",
  "cockhead",
  "cockknob",
  "cocklicker",
  "cocklover",
  "cocknob",
  "cockqueen",
  "cockrider",
  "cocksman",
  "cocksmith",
  "cocksmoker",
  "cocksucer",
  "cocksuck",
  "cocksucked",
  "cocksucker",
  "cocksucking",
  "cocktail",
  "cocktease",
  "cocky",
  "cohee",
  "coitus",
  "color",
  "colored",
  "coloured",
  "commie",
  "communist",
  "condom",
  "conservative",
  "conspiracy",
  "coolie",
  "cooly",
  "coon",
  "coondog",
  "copulate",
  "cornhole",
  "corruption",
  "cra5h",
  "crabs",
  "crack",
  "crackpipe",
  "crackwhore",
  "crack-whore",
  "crap",
  "crapola",
  "crapper",
  "crappy",
  "crash",
  "creamy",
  "crime",
  "crimes",
  "criminal",
  "criminals",
  "crotch",
  "crotchjockey",
  "crotchmonkey",
  "crotchrot",
  "cum",
  "cumbubble",
  "cumfest",
  "cumjockey",
  "cumm",
  "cummer",
  "cumming",
  "cumquat",
  "cumqueen",
  "cumshot",
  "cunilingus",
  "cunillingus",
  "cunn",
  "cunnilingus",
  "cunntt",
  "cunt",
  "cunteyed",
  "cuntfuck",
  "cuntfucker",
  "cuntlick",
  "cuntlicker",
  "cuntlicking",
  "cuntsucker",
  "cybersex",
  "cyberslimer",
  "dago",
  "dahmer",
  "dammit",
  "damn",
  "damnation",
  "damnit",
  "darkie",
  "darky",
  "datnigga",
  "dead",
  "deapthroat",
  "death",
  "deepthroat",
  "defecate",
  "dego",
  "demon",
  "deposit",
  "desire",
  "destroy",
  "deth",
  "devil",
  "devilworshipper",
  "dick",
  "dickbrain",
  "dickforbrains",
  "dickhead",
  "dickless",
  "dicklick",
  "dicklicker",
  "dickman",
  "dickwad",
  "dickweed",
  "diddle",
  "die",
  "died",
  "dies",
  "dike",
  "dildo",
  "dingleberry",
  "dink",
  "dipshit",
  "dipstick",
  "dirty",
  "disease",
  "diseases",
  "disturbed",
  "dive",
  "dix",
  "dixiedike",
  "dixiedyke",
  "doggiestyle",
  "doggystyle",
  "dong",
  "doodoo",
  "doo-doo",
  "doom",
  "dope",
  "dragqueen",
  "dragqween",
  "dripdick",
  "drug",
  "drunk",
  "drunken",
  "dumb",
  "dumbass",
  "dumbbitch",
  "dumbfuck",
  "dyefly",
  "dyke",
  "easyslut",
  "eatballs",
  "eatme",
  "eatpussy",
  "ecstacy",
  "ejaculate",
  "ejaculated",
  "ejaculating",
  "ejaculation",
  "enema",
  "enemy",
  "erect",
  "erection",
  "ero",
  "escort",
  "ethiopian",
  "ethnic",
  "european",
  "evl",
  "excrement",
  "execute",
  "executed",
  "execution",
  "executioner",
  "explosion",
  "facefucker",
  "faeces",
  "fag",
  "fagging",
  "faggot",
  "fagot",
  "failed",
  "failure",
  "fairies",
  "fairy",
  "faith",
  "fannyfucker",
  "fart",
  "farted",
  "farting",
  "farty",
  "fastfuck",
  "fat",
  "fatah",
  "fatass",
  "fatfuck",
  "fatfucker",
  "fatso",
  "fckcum",
  "fear",
  "feces",
  "felatio",
  "felch",
  "felcher",
  "felching",
  "fellatio",
  "feltch",
  "feltcher",
  "feltching",
  "fetish",
  "fight",
  "filipina",
  "filipino",
  "fingerfood",
  "fingerfuck",
  "fingerfucked",
  "fingerfucker",
  "fingerfuckers",
  "fingerfucking",
  "fire",
  "firing",
  "fister",
  "fistfuck",
  "fistfucked",
  "fistfucker",
  "fistfucking",
  "fisting",
  "flange",
  "flasher",
  "flatulence",
  "floo",
  "flydie",
  "flydye",
  "fok",
  "fondle",
  "footaction",
  "footfuck",
  "footfucker",
  "footlicker",
  "footstar",
  "fore",
  "foreskin",
  "forni",
  "fornicate",
  "foursome",
  "fourtwenty",
  "fraud",
  "freakfuck",
  "freakyfucker",
  "freefuck",
  "fu",
  "fubar",
  "fuc",
  "fucck",
  "fuck",
  "fucka",
  "fuckable",
  "fuckbag",
  "fuckbuddy",
  "fucked",
  "fuckedup",
  "fucker",
  "fuckers",
  "fuckface",
  "fuckfest",
  "fuckfreak",
  "fuckfriend",
  "fuckhead",
  "fuckher",
  "fuckin",
  "fuckina",
  "fucking",
  "fuckingbitch",
  "fuckinnuts",
  "fuckinright",
  "fuckit",
  "fuckknob",
  "fuckme",
  "fuckmehard",
  "fuckmonkey",
  "fuckoff",
  "fuckpig",
  "fucks",
  "fucktard",
  "fuckwhore",
  "fuckyou",
  "fudgepacker",
  "fugly",
  "fuk",
  "fuks",
  "funeral",
  "funfuck",
  "fungus",
  "fuuck",
  "gangbang",
  "gangbanged",
  "gangbanger",
  "gangsta",
  "gatorbait",
  "gay",
  "gaymuthafuckinwhore",
  "gaysex",
  "geez",
  "geezer",
  "geni",
  "genital",
  "german",
  "getiton",
  "gin",
  "ginzo",
  "gipp",
  "girls",
  "givehead",
  "glazeddonut",
  "gob",
  "god",
  "godammit",
  "goddamit",
  "goddammit",
  "goddamn",
  "goddamned",
  "goddamnes",
  "goddamnit",
  "goddamnmuthafucker",
  "goldenshower",
  "gonorrehea",
  "gonzagas",
  "gook",
  "gotohell",
  "goy",
  "goyim",
  "greaseball",
  "gringo",
  "groe",
  "gross",
  "grostulation",
  "gubba",
  "gummer",
  "gun",
  "gyp",
  "gypo",
  "gypp",
  "gyppie",
  "gyppo",
  "gyppy",
  "hamas",
  "handjob",
  "hapa",
  "harder",
  "hardon",
  "harem",
  "headfuck",
  "headlights",
  "hebe",
  "heeb",
  "hell",
  "henhouse",
  "heroin",
  "herpes",
  "heterosexual",
  "hijack",
  "hijacker",
  "hijacking",
  "hillbillies",
  "hindoo",
  "hiscock",
  "hitler",
  "hitlerism",
  "hitlerist",
  "hiv",
  "ho",
  "hobo",
  "hodgie",
  "hoes",
  "hole",
  "holestuffer",
  "homicide",
  "homo",
  "homobangers",
  "homosexual",
  "honger",
  "honk",
  "honkers",
  "honkey",
  "honky",
  "hook",
  "hooker",
  "hookers",
  "hooters",
  "hore",
  "hork",
  "horn",
  "horney",
  "horniest",
  "horny",
  "horseshit",
  "hosejob",
  "hoser",
  "hostage",
  "hotdamn",
  "hotpussy",
  "hottotrot",
  "hummer",
  "husky",
  "hussy",
  "hustler",
  "hymen",
  "hymie",
  "iblowu",
  "idiot",
  "ikey",
  "illegal",
  "incest",
  "insest",
  "intercourse",
  "interracial",
  "intheass",
  "inthebuff",
  "israel",
  "israeli",
  "israel's",
  "italiano",
  "itch",
  "jackass",
  "jackoff",
  "jackshit",
  "jacktheripper",
  "jade",
  "jap",
  "japanese",
  "japcrap",
  "jebus",
  "jeez",
  "jerkoff",
  "jesus",
  "jesuschrist",
  "jew",
  "jewish",
  "jiga",
  "jigaboo",
  "jigg",
  "jigga",
  "jiggabo",
  "jigger",
  "jiggy",
  "jihad",
  "jijjiboo",
  "jimfish",
  "jism",
  "jiz",
  "jizim",
  "jizjuice",
  "jizm",
  "jizz",
  "jizzim",
  "jizzum",
  "joint",
  "juggalo",
  "jugs",
  "junglebunny",
  "kaffer",
  "kaffir",
  "kaffre",
  "kafir",
  "kanake",
  "kid",
  "kigger",
  "kike",
  "kill",
  "killed",
  "killer",
  "killing",
  "kills",
  "kink",
  "kinky",
  "kissass",
  "kkk",
  "knife",
  "knockers",
  "kock",
  "kondum",
  "koon",
  "kotex",
  "krap",
  "krappy",
  "kraut",
  "kum",
  "kumbubble",
  "kumbullbe",
  "kummer",
  "kumming",
  "kumquat",
  "kums",
  "kunilingus",
  "kunnilingus",
  "kunt",
  "ky",
  "kyke",
  "lactate",
  "laid",
  "lapdance",
  "latin",
  "lesbain",
  "lesbayn",
  "lesbian",
  "lesbin",
  "lesbo",
  "lez",
  "lezbe",
  "lezbefriends",
  "lezbo",
  "lezz",
  "lezzo",
  "liberal",
  "libido",
  "licker",
  "lickme",
  "lies",
  "limey",
  "limpdick",
  "limy",
  "lingerie",
  "liquor",
  "livesex",
  "loadedgun",
  "lolita",
  "looser",
  "loser",
  "lotion",
  "lovebone",
  "lovegoo",
  "lovegun",
  "lovejuice",
  "lovemuscle",
  "lovepistol",
  "loverocket",
  "lowlife",
  "lsd",
  "lubejob",
  "lucifer",
  "luckycammeltoe",
  "lugan",
  "lynch",
  "macaca",
  "mad",
  "mafia",
  "magicwand",
  "mams",
  "manhater",
  "manpaste",
  "marijuana",
  "mastabate",
  "mastabater",
  "masterbate",
  "masterblaster",
  "mastrabator",
  "masturbate",
  "masturbating",
  "mattressprincess",
  "meatbeatter",
  "meatrack",
  "meth",
  "mexican",
  "mgger",
  "mggor",
  "mickeyfinn",
  "mideast",
  "milf",
  "minority",
  "mockey",
  "mockie",
  "mocky",
  "mofo",
  "moky",
  "moles",
  "molest",
  "molestation",
  "molester",
  "molestor",
  "moneyshot",
  "mooncricket",
  "mormon",
  "moron",
  "moslem",
  "mosshead",
  "mothafuck",
  "mothafucka",
  "mothafuckaz",
  "mothafucked",
  "mothafucker",
  "mothafuckin",
  "mothafucking",
  "mothafuckings",
  "motherfuck",
  "motherfucked",
  "motherfucker",
  "motherfuckin",
  "motherfucking",
  "motherfuckings",
  "motherlovebone",
  "muff",
  "muffdive",
  "muffdiver",
  "muffindiver",
  "mufflikcer",
  "mulatto",
  "muncher",
  "munt",
  "murder",
  "murderer",
  "muslim",
  "naked",
  "narcotic",
  "nasty",
  "nastybitch",
  "nastyho",
  "nastyslut",
  "nastywhore",
  "nazi",
  "necro",
  "negro",
  "negroes",
  "negroid",
  "negro's",
  "nig",
  "niger",
  "nigerian",
  "nigerians",
  "nigg",
  "nigga",
  "niggah",
  "niggaracci",
  "niggard",
  "niggarded",
  "niggarding",
  "niggardliness",
  "niggardliness's",
  "niggardly",
  "niggards",
  "niggard's",
  "niggaz",
  "nigger",
  "niggerhead",
  "niggerhole",
  "niggers",
  "nigger's",
  "niggle",
  "niggled",
  "niggles",
  "niggling",
  "nigglings",
  "niggor",
  "niggur",
  "niglet",
  "nignog",
  "nigr",
  "nigra",
  "nigre",
  "nip",
  "nipple",
  "nipplering",
  "nittit",
  "nlgger",
  "nlggor",
  "nofuckingway",
  "nook",
  "nookey",
  "nookie",
  "noonan",
  "nooner",
  "nude",
  "nudger",
  "nuke",
  "nutfucker",
  "nymph",
  "ontherag",
  "oral",
  "orga",
  "orgasim",
  "orgasm",
  "orgies",
  "orgy",
  "osama",
  "paki",
  "palesimian",
  "palestinian",
  "pansies",
  "pansy",
  "panti",
  "panties",
  "payo",
  "pearlnecklace",
  "peck",
  "pecker",
  "peckerwood",
  "pee",
  "peehole",
  "pee-pee",
  "peepshow",
  "peepshpw",
  "pendy",
  "penetration",
  "peni5",
  "penile",
  "penis",
  "penises",
  "penthouse",
  "period",
  "perv",
  "phonesex",
  "phuk",
  "phuked",
  "phuking",
  "phukked",
  "phukking",
  "phungky",
  "phuq",
  "pi55",
  "picaninny",
  "piccaninny",
  "pickaninny",
  "piker",
  "pikey",
  "piky",
  "pimp",
  "pimped",
  "pimper",
  "pimpjuic",
  "pimpjuice",
  "pimpsimp",
  "pindick",
  "piss",
  "pissed",
  "pisser",
  "pisses",
  "pisshead",
  "pissin",
  "pissing",
  "pissoff",
  "pistol",
  "pixie",
  "pixy",
  "playboy",
  "playgirl",
  "pocha",
  "pocho",
  "pocketpool",
  "pohm",
  "polack",
  "pom",
  "pommie",
  "pommy",
  "poo",
  "poon",
  "poontang",
  "poop",
  "pooper",
  "pooperscooper",
  "pooping",
  "poorwhitetrash",
  "popimp",
  "porchmonkey",
  "porn",
  "pornflick",
  "pornking",
  "porno",
  "pornography",
  "pornprincess",
  "pot",
  "poverty",
  "premature",
  "pric",
  "prick",
  "prickhead",
  "primetime",
  "propaganda",
  "pros",
  "prostitute",
  "protestant",
  "pu55i",
  "pu55y",
  "pube",
  "pubic",
  "pubiclice",
  "pud",
  "pudboy",
  "pudd",
  "puddboy",
  "puke",
  "puntang",
  "purinapricness",
  "puss",
  "pussie",
  "pussies",
  "pussy",
  "pussycat",
  "pussyeater",
  "pussyfucker",
  "pussylicker",
  "pussylips",
  "pussylover",
  "pussypounder",
  "pusy",
  "quashie",
  "queef",
  "queer",
  "quickie",
  "quim",
  "ra8s",
  "rabbi",
  "racial",
  "racist",
  "radical",
  "radicals",
  "raghead",
  "randy",
  "rape",
  "raped",
  "raper",
  "rapist",
  "rearend",
  "rearentry",
  "rectum",
  "redlight",
  "redneck",
  "reefer",
  "reestie",
  "refugee",
  "reject",
  "remains",
  "rentafuck",
  "republican",
  "rere",
  "retard",
  "retarded",
  "ribbed",
  "rigger",
  "rimjob",
  "rimming",
  "roach",
  "robber",
  "roundeye",
  "rump",
  "russki",
  "russkie",
  "sadis",
  "sadom",
  "samckdaddy",
  "sandm",
  "sandnigger",
  "satan",
  "scag",
  "scallywag",
  "scat",
  "schlong",
  "screw",
  "screwyou",
  "scrotum",
  "scum",
  "semen",
  "seppo",
  "servant",
  "sex",
  "sexed",
  "sexfarm",
  "sexhound",
  "sexhouse",
  "sexing",
  "sexkitten",
  "sexpot",
  "sexslave",
  "sextogo",
  "sextoy",
  "sextoys",
  "sexual",
  "sexually",
  "sexwhore",
  "sexy",
  "sexymoma",
  "sexy-slim",
  "shag",
  "shaggin",
  "shagging",
  "shat",
  "shav",
  "shawtypimp",
  "sheeney",
  "shhit",
  "shinola",
  "shit",
  "shitcan",
  "shitdick",
  "shite",
  "shiteater",
  "shited",
  "shitface",
  "shitfaced",
  "shitfit",
  "shitforbrains",
  "shitfuck",
  "shitfucker",
  "shitfull",
  "shithapens",
  "shithappens",
  "shithead",
  "shithouse",
  "shiting",
  "shitlist",
  "shitola",
  "shitoutofluck",
  "shits",
  "shitstain",
  "shitted",
  "shitter",
  "shitting",
  "shitty",
  "shoot",
  "shooting",
  "shortfuck",
  "showtime",
  "sick",
  "sissy",
  "sixsixsix",
  "sixtynine",
  "sixtyniner",
  "skank",
  "skankbitch",
  "skankfuck",
  "skankwhore",
  "skanky",
  "skankybitch",
  "skankywhore",
  "skinflute",
  "skum",
  "skumbag",
  "slant",
  "slanteye",
  "slapper",
  "slaughter",
  "slav",
  "slave",
  "slavedriver",
  "sleezebag",
  "sleezeball",
  "slime",
  "slimeball",
  "slimebucket",
  "slopehead",
  "slopey",
  "slopy",
  "slut",
  "sluts",
  "slutt",
  "slutting",
  "slutty",
  "slutwear",
  "slutwhore",
  "smack",
  "smackthemonkey",
  "smut",
  "snatch",
  "snatchpatch",
  "snigger",
  "sniggered",
  "sniggering",
  "sniggers",
  "snigger's",
  "sniper",
  "snot",
  "snowback",
  "snownigger",
  "sob",
  "sodom",
  "sodomise",
  "sodomite",
  "sodomize",
  "sodomy",
  "sonofabitch",
  "sonofbitch",
  "sooty",
  "sos",
  "soviet",
  "spaghettibender",
  "spaghettinigger",
  "spank",
  "spankthemonkey",
  "sperm",
  "spermacide",
  "spermbag",
  "spermhearder",
  "spermherder",
  "spic",
  "spick",
  "spig",
  "spigotty",
  "spik",
  "spit",
  "spitter",
  "splittail",
  "spooge",
  "spreadeagle",
  "spunk",
  "spunky",
  "squaw",
  "stagg",
  "stiffy",
  "strapon",
  "stringer",
  "stripclub",
  "stroke",
  "stroking",
  "stupid",
  "stupidfuck",
  "stupidfucker",
  "suck",
  "suckdick",
  "sucker",
  "suckme",
  "suckmyass",
  "suckmydick",
  "suckmytit",
  "suckoff",
  "suicide",
  "swallow",
  "swallower",
  "swalow",
  "swastika",
  "sweetness",
  "syphilis",
  "taboo",
  "taff",
  "tampon",
  "tang",
  "tantra",
  "tarbaby",
  "tard",
  "teat",
  "terror",
  "terrorist",
  "teste",
  "testicle",
  "testicles",
  "thicklips",
  "thirdeye",
  "thirdleg",
  "threesome",
  "threeway",
  "timbernigger",
  "tinkle",
  "tit",
  "titbitnipply",
  "titfuck",
  "titfucker",
  "titfuckin",
  "titjob",
  "titlicker",
  "titlover",
  "tits",
  "tittie",
  "titties",
  "titty",
  "tnt",
  "toilet",
  "tongethruster",
  "tongue",
  "tonguethrust",
  "tonguetramp",
  "tortur",
  "torture",
  "tosser",
  "towelhead",
  "trailertrash",
  "tramp",
  "trannie",
  "tranny",
  "transexual",
  "transsexual",
  "transvestite",
  "triplex",
  "trisexual",
  "trojan",
  "trots",
  "tuckahoe",
  "tunneloflove",
  "turd",
  "turnon",
  "twat",
  "twink",
  "twinkie",
  "twobitwhore",
  "uck",
  "uk",
  "unfuckable",
  "upskirt",
  "uptheass",
  "upthebutt",
  "urinary",
  "urinate",
  "urine",
  "usama",
  "uterus",
  "vagina",
  "vaginal",
  "vatican",
  "vibr",
  "vibrater",
  "vibrator",
  "vietcong",
  "violence",
  "virgin",
  "virginbreaker",
  "vomit",
  "vulva",
  "wab",
  "wank",
  "wanker",
  "wanking",
  "waysted",
  "weapon",
  "weenie",
  "weewee",
  "welcher",
  "welfare",
  "wetb",
  "wetback",
  "wetspot",
  "whacker",
  "whash",
  "whigger",
  "whiskey",
  "whiskeydick",
  "whiskydick",
  "whit",
  "whitenigger",
  "whites",
  "whitetrash",
  "whitey",
  "whiz",
  "whop",
  "whore",
  "whorefucker",
  "whorehouse",
  "wigger",
  "willie",
  "williewanker",
  "willy",
  "wn",
  "wog",
  "women's",
  "wop",
  "wtf",
  "wuss",
  "wuzzie",
  "xtc",
  "xxx",
  "yankee",
  "yellowman",
  "zigabo",
  "zipperhead"
];
var ensureNamesTableSchema3 = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS names (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ip_address TEXT,
      country TEXT,
      city TEXT,
      user_agent TEXT,
      asn TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  const { results } = await env2.DB.prepare("PRAGMA table_info(names)").run();
  const existingColumns = new Set((results || []).map((col) => col.name));
  const missingColumns = [
    ["ip_address", "TEXT"],
    ["country", "TEXT"],
    ["city", "TEXT"],
    ["user_agent", "TEXT"],
    ["asn", "TEXT"]
  ].filter(([columnName]) => !existingColumns.has(columnName));
  for (const [columnName, columnType] of missingColumns) {
    await env2.DB.prepare(`ALTER TABLE names ADD COLUMN ${columnName} ${columnType}`).run();
  }
}, "ensureNamesTableSchema");
var ensureSettingsTableSchema = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSettingsTableSchema");
var ensureSecurityTables = /* @__PURE__ */ __name2(async (env2) => {
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS banned_asns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asn TEXT NOT NULL UNIQUE,
      reason TEXT,
      expires_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  const { results: asnCols } = await env2.DB.prepare("PRAGMA table_info(banned_asns)").run();
  const asnColumnNames = new Set((asnCols || []).map((col) => col.name));
  if (!asnColumnNames.has("expires_at")) {
    await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN expires_at TIMESTAMP").run();
  }
  if (!asnColumnNames.has("ban_type")) {
    await env2.DB.prepare("ALTER TABLE banned_asns ADD COLUMN ban_type TEXT").run();
    await env2.DB.prepare("UPDATE banned_asns SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
  }
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS abuse_scores (
      ip_address TEXT PRIMARY KEY,
      score INTEGER NOT NULL DEFAULT 0,
      last_event TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS subnet_rate_limits (
      subnet_key TEXT PRIMARY KEY,
      hit_count INTEGER NOT NULL DEFAULT 0,
      window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  await env2.DB.prepare(
    `CREATE TABLE IF NOT EXISTS operations_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op_name TEXT NOT NULL,
      actor_type TEXT,
      actor TEXT,
      target TEXT,
      details TEXT,
      status TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
}, "ensureSecurityTables");
var logOperation = /* @__PURE__ */ __name2(async (env2, { opName, actorType, actor, target, details, status }) => {
  try {
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(opName, actorType || null, actor || null, target || null, details || null, status || "ok").run();
  } catch {
  }
}, "logOperation");
var getSubnetKey = /* @__PURE__ */ __name2((ip) => {
  if (!ip) return "unknown";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
  }
  if (ip.includes(":")) {
    const parts = ip.split(":").filter(Boolean).slice(0, 4);
    if (parts.length > 0) {
      return `${parts.join(":")}::/64`;
    }
  }
  return `raw:${ip}`;
}, "getSubnetKey");
var addOffenseScore = /* @__PURE__ */ __name2(async (env2, ip, delta, reason) => {
  const normalizedIp = String(ip || "").trim();
  if (!normalizedIp) return { score: 0, autoBanned: false };
  const { results } = await env2.DB.prepare(
    "SELECT score, last_event FROM abuse_scores WHERE ip_address = ? LIMIT 1"
  ).bind(normalizedIp).run();
  const current = results?.[0];
  const currentScore = Number(current?.score || 0);
  const now = Date.now();
  const lastEventTs = current?.last_event ? new Date(current.last_event).getTime() : now;
  const decaySteps = Math.max(0, Math.floor((now - lastEventTs) / (6 * 60 * 60 * 1e3)));
  const decayedScore = Math.max(0, currentScore - decaySteps);
  const newScore = decayedScore + Math.max(0, Number(delta) || 0);
  await env2.DB.prepare(
    `INSERT INTO abuse_scores (ip_address, score, last_event)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(ip_address) DO UPDATE SET
       score = excluded.score,
       last_event = CURRENT_TIMESTAMP`
  ).bind(normalizedIp, newScore).run();
  if (newScore >= 8) {
    const expiresAt = new Date(now + 3 * 24 * 60 * 60 * 1e3).toISOString().slice(0, 19).replace("T", " ");
    await env2.DB.prepare(
      `INSERT INTO banned_ips (ip_address, reason, expires_at, ban_type)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         reason = excluded.reason,
         expires_at = excluded.expires_at,
         ban_type = excluded.ban_type,
         created_at = CURRENT_TIMESTAMP`
    ).bind(normalizedIp, `Auto-ban: ${reason} (abuse score ${newScore})`, expiresAt, "full").run();
    return { score: newScore, autoBanned: true, expiresAt };
  }
  return { score: newScore, autoBanned: false };
}, "addOffenseScore");
var normalizeAsn2 = /* @__PURE__ */ __name2((rawAsn) => {
  const cleaned = String(rawAsn || "").trim().toUpperCase().replace(/^AS/, "");
  if (!cleaned) return null;
  const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
  const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
  if (!/^\d{1,10}$/.test(normalizedDigits)) return null;
  return `AS${normalizedDigits}`;
}, "normalizeAsn");
var isPrivilegedCommandInput = /* @__PURE__ */ __name2((rawName) => /^\/ban-(ip|asn)\b/i.test(String(rawName || "").trim()), "isPrivilegedCommandInput");
var onRequestPost14 = /* @__PURE__ */ __name2(async ({ request, env: env2, waitUntil }) => {
  try {
    await ensureNamesTableSchema3(env2);
    await ensureSettingsTableSchema(env2);
    await ensureSecurityTables(env2);
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env2.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    if (!bannedColumnNames.has("ban_type")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN ban_type TEXT").run();
      await env2.DB.prepare("UPDATE banned_ips SET ban_type = 'full' WHERE ban_type IS NULL OR trim(ban_type) = ''").run();
    }
    const { name, token, website } = await request.json();
    const ip = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
    const country = request.headers.get("CF-IPCountry") || request.cf?.country || "Local";
    const city = request.cf?.city || "Unknown City";
    const asn = normalizeAsn2(request.cf?.asn) || "Unknown ASN";
    const userAgent = request.headers.get("User-Agent") || "Unknown Device";
    if (isPrivilegedCommandInput(name)) {
      await logOperation(env2, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: "blocked_privileged_command_pattern",
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: "Command-style input is not allowed here."
      }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    await env2.DB.prepare(
      "DELETE FROM banned_ips WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    await env2.DB.prepare(
      "DELETE FROM banned_asns WHERE expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now')"
    ).run();
    const { results: banned } = await env2.DB.prepare(
      `SELECT ip_address, reason, expires_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_ips
       WHERE ip_address = ?
       AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
       LIMIT 1`
    ).bind(ip).run();
    if (banned && banned.length > 0) {
      const activeBan = banned[0];
      await logOperation(env2, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: `blocked_by_ip_ban;type=${activeBan.ban_type || "full"}`,
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: activeBan.ban_type === "shadow" ? "You are banned from submitting names." : "You are banned from this website.",
        reason: activeBan.reason || "No reason provided.",
        expires_at: activeBan.expires_at,
        ban_type: activeBan.ban_type || "full"
      }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    const asnDigitsOnly = asn.startsWith("AS") ? asn.slice(2) : asn;
    const { results: bannedAsns } = await env2.DB.prepare(
      `SELECT asn, reason, expires_at, COALESCE(ban_type, 'full') AS ban_type
       FROM banned_asns
       WHERE asn IN (?, ?)
       AND (expires_at IS NULL OR datetime(expires_at) > datetime('now'))
       LIMIT 1`
    ).bind(asn, asnDigitsOnly).run();
    if (bannedAsns && bannedAsns.length > 0) {
      const activeBan = bannedAsns[0];
      await logOperation(env2, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: String(asn),
        details: `blocked_by_asn_ban;type=${activeBan.ban_type || "full"}`,
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: activeBan.ban_type === "shadow" ? "Your network is banned from submitting names." : "Your network provider is banned from this website.",
        reason: activeBan.reason || "No reason provided.",
        expires_at: activeBan.expires_at,
        ban_type: activeBan.ban_type || "full"
      }), { status: 403, headers: { "Content-Type": "application/json" } });
    }
    const { results: settings } = await env2.DB.prepare(
      `SELECT key, value FROM site_settings WHERE key IN (
        'guestbook_locked',
        'guestbook_lock_message',
        'cooldown_enabled',
        'cooldown_minutes',
        'subnet_protection_enabled',
        'auto_ban_enabled'
      )`
    ).run();
    const settingsMap = new Map((settings || []).map((row) => [row.key, row.value]));
    const guestbookLocked = settingsMap.get("guestbook_locked") === "1";
    const cooldownEnabled = settingsMap.get("cooldown_enabled") !== "0";
    const cooldownMinutesRaw = Number(settingsMap.get("cooldown_minutes"));
    const cooldownMinutes = Number.isFinite(cooldownMinutesRaw) && cooldownMinutesRaw > 0 ? cooldownMinutesRaw : 5;
    const subnetProtectionEnabled = settingsMap.get("subnet_protection_enabled") !== "0";
    const autoBanEnabled = settingsMap.get("auto_ban_enabled") !== "0";
    if (String(website || "").trim()) {
      if (autoBanEnabled) {
        await addOffenseScore(env2, ip, 3, "honeypot triggered");
      }
      await logOperation(env2, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: "blocked_honeypot_triggered",
        status: "blocked"
      });
      return new Response(JSON.stringify({ error: "Request blocked." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (guestbookLocked) {
      await logOperation(env2, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: "blocked_guestbook_locked",
        status: "blocked"
      });
      return new Response(JSON.stringify({
        error: settingsMap.get("guestbook_lock_message") || "Guestbook is temporarily locked by admin.",
        code: "GUESTBOOK_LOCKED"
      }), {
        status: 403,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (subnetProtectionEnabled) {
      const subnetKey = getSubnetKey(ip);
      const { results: subnetRows } = await env2.DB.prepare(
        "SELECT hit_count, window_start FROM subnet_rate_limits WHERE subnet_key = ? LIMIT 1"
      ).bind(subnetKey).run();
      const subnetState = subnetRows?.[0];
      const nowMs = Date.now();
      const windowMs = 10 * 60 * 1e3;
      let subnetHits = 1;
      if (subnetState?.window_start) {
        const windowStartMs = new Date(subnetState.window_start).getTime();
        if (nowMs - windowStartMs <= windowMs) {
          subnetHits = Number(subnetState.hit_count || 0) + 1;
        }
      }
      await env2.DB.prepare(
        `INSERT INTO subnet_rate_limits (subnet_key, hit_count, window_start)
         VALUES (?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(subnet_key) DO UPDATE SET
           hit_count = excluded.hit_count,
           window_start = CASE
             WHEN datetime(subnet_rate_limits.window_start, '+10 minutes') <= datetime('now')
               THEN CURRENT_TIMESTAMP
             ELSE subnet_rate_limits.window_start
           END`
      ).bind(subnetKey, subnetHits).run();
      if (subnetHits > 12) {
        const scoreResult = autoBanEnabled ? await addOffenseScore(env2, ip, 2, "subnet flooding") : { autoBanned: false, score: 0 };
        if (scoreResult.autoBanned) {
          return new Response(JSON.stringify({
            error: "You are banned from this website.",
            reason: `Auto-ban triggered due to repeated abuse (score ${scoreResult.score}).`,
            expires_at: scoreResult.expiresAt
          }), { status: 403, headers: { "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({ error: "Too many submissions from your network. Please wait and try again." }), {
          status: 429,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
    if (!name || !name.trim()) {
      return new Response(JSON.stringify({ error: "Name is required" }), { status: 400 });
    }
    const lowerName = name.toLowerCase();
    const containsBadWord = badWords.some((word) => lowerName.includes(word.toLowerCase()));
    if (containsBadWord) {
      const scoreResult = autoBanEnabled ? await addOffenseScore(env2, ip, 3, "inappropriate language") : { autoBanned: false, score: 0 };
      if (scoreResult.autoBanned) {
        return new Response(JSON.stringify({
          error: "You are banned from this website.",
          reason: `Auto-ban triggered due to repeated abuse (score ${scoreResult.score}).`,
          expires_at: scoreResult.expiresAt
        }), { status: 403, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ error: "Please use appropriate language." }), { status: 400 });
    }
    if (env2.TURNSTILE_SECRET_KEY && token) {
      const formData = new FormData();
      formData.append("secret", env2.TURNSTILE_SECRET_KEY);
      formData.append("response", token);
      formData.append("remoteip", ip);
      const url = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
      const result = await fetch(url, { body: formData, method: "POST" });
      const outcome = await result.json();
      if (!outcome.success) {
        if (autoBanEnabled) {
          await addOffenseScore(env2, ip, 1, "captcha validation failure");
        }
        return new Response(JSON.stringify({ error: "Captcha validation failed." }), { status: 400 });
      }
    } else if (env2.TURNSTILE_SECRET_KEY && !token) {
      return new Response(JSON.stringify({ error: "Captcha required." }), { status: 400 });
    }
    if (cooldownEnabled) {
      const { results } = await env2.DB.prepare(
        "SELECT created_at FROM names WHERE ip_address = ? ORDER BY created_at DESC LIMIT 1"
      ).bind(ip).run();
      if (results && results.length > 0) {
        const lastPostDate = new Date(results[0].created_at).getTime();
        const now = Date.now();
        const cooldownMs = cooldownMinutes * 60 * 1e3;
        if (now - lastPostDate < cooldownMs) {
          const scoreResult = autoBanEnabled ? await addOffenseScore(env2, ip, 2, "rapid posting") : { autoBanned: false, score: 0 };
          if (scoreResult.autoBanned) {
            return new Response(JSON.stringify({
              error: "You are banned from this website.",
              reason: `Auto-ban triggered due to repeated abuse (score ${scoreResult.score}).`,
              expires_at: scoreResult.expiresAt
            }), { status: 403, headers: { "Content-Type": "application/json" } });
          }
          return new Response(JSON.stringify({ error: `You are posting too fast. Please wait ${cooldownMinutes} minute(s).` }), { status: 429 });
        }
      }
    }
    const { success } = await env2.DB.prepare(
      "INSERT INTO names (name, ip_address, country, city, user_agent, asn) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(name, ip, country, city, userAgent, asn).run();
    if (success) {
      await logOperation(env2, {
        opName: "submit_name",
        actorType: "visitor",
        actor: ip,
        target: name,
        details: `asn=${asn};country=${country}`,
        status: "ok"
      });
      if (env2.DISCORD_WEBHOOK_URL) {
        waitUntil(
          fetch(env2.DISCORD_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: `\u{1F4D6} **New Guestbook Entry!**
**Name:** ${name}
**IP:** ||${ip}||`
            })
          })
        );
      }
      return new Response(JSON.stringify({ message: "Name saved successfully!" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    } else {
      throw new Error("Failed to insert");
    }
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var normalizeAsn3 = /* @__PURE__ */ __name2((input) => {
  const cleaned = String(input || "").trim().toUpperCase().replace(/^AS/, "");
  if (!cleaned) return null;
  const decimalMatch = cleaned.match(/^(\d+)\.0+$/);
  const normalizedDigits = decimalMatch ? decimalMatch[1] : cleaned;
  if (!/^\d{1,10}$/.test(normalizedDigits)) return null;
  return `AS${normalizedDigits}`;
}, "normalizeAsn");
var onRequestPost15 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_asns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asn TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    const { asn } = await request.json();
    const normalizedAsn = normalizeAsn3(asn);
    if (!normalizedAsn) {
      return new Response(JSON.stringify({ error: "Valid ASN is required (example: AS13335)" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success } = await env2.DB.prepare("DELETE FROM banned_asns WHERE asn = ?").bind(normalizedAsn).run();
    if (!success) {
      throw new Error("Failed to unban ASN");
    }
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_unban_asn", "admin", "panel", normalizedAsn, "manual_unban", "ok").run();
    return new Response(JSON.stringify({ message: `ASN ${normalizedAsn} unbanned successfully` }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var isValidIPv42 = /* @__PURE__ */ __name2((ip) => {
  const parts = String(ip || "").trim().split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}, "isValidIPv4");
var isValidIPv62 = /* @__PURE__ */ __name2((ip) => {
  const value = String(ip || "").trim();
  if (!value.includes(":")) return false;
  if (!/^[0-9a-fA-F:]+$/.test(value)) return false;
  const pieces = value.split(":");
  if (pieces.length < 3 || pieces.length > 8) return false;
  return true;
}, "isValidIPv6");
var isValidIpAddress2 = /* @__PURE__ */ __name2((ip) => isValidIPv42(ip) || isValidIPv62(ip), "isValidIpAddress");
var onRequestPost16 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS banned_ips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT,
        expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS operations_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op_name TEXT NOT NULL,
        actor_type TEXT,
        actor TEXT,
        target TEXT,
        details TEXT,
        status TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    const { results: bannedColumns } = await env2.DB.prepare("PRAGMA table_info(banned_ips)").run();
    const bannedColumnNames = new Set((bannedColumns || []).map((col) => col.name));
    if (!bannedColumnNames.has("expires_at")) {
      await env2.DB.prepare("ALTER TABLE banned_ips ADD COLUMN expires_at TIMESTAMP").run();
    }
    const unauthorizedResponse2 = await requireAdminAuth(request, env2);
    if (unauthorizedResponse2) return unauthorizedResponse2;
    const { ip } = await request.json();
    if (!ip) {
      return new Response(JSON.stringify({ error: "IP address is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const normalizedIp = String(ip).trim();
    if (!isValidIpAddress2(normalizedIp)) {
      return new Response(JSON.stringify({ error: "Invalid IP address format" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    const { success } = await env2.DB.prepare("DELETE FROM banned_ips WHERE ip_address = ?").bind(normalizedIp).run();
    if (!success) {
      throw new Error("Failed to unban IP");
    }
    await env2.DB.prepare(
      `INSERT INTO operations_log (op_name, actor_type, actor, target, details, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind("admin_unban_ip", "admin", "panel", normalizedIp, "manual_unban", "ok").run();
    return new Response(JSON.stringify({ message: `IP ${ip} unbanned successfully` }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var onRequestPost17 = /* @__PURE__ */ __name2(async ({ request, env: env2 }) => {
  try {
    const { password } = await request.json();
    if (!env2.ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: "Server misconfiguration" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (password === env2.ADMIN_PASSWORD) {
      const token = await issueAdminToken(env2);
      return new Response(JSON.stringify({ authenticated: true, token, expiresIn: 7200 }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify({ error: "Wrong password" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Internal Error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}, "onRequestPost");
var DEFAULT_ARCADE_PIN = "5643";
var ATTEMPT_WINDOW_MS = 15 * 60 * 1e3;
var MAX_PIN_ATTEMPTS = 8;
var response2 = /* @__PURE__ */ __name2((body, status) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store" }
}), "response");
async function onRequestPost18({ request, env: env2 }) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return response2({ error: "Send a valid PIN." }, 400);
    }
    if (typeof body?.pin !== "string" || !/^\d{4}$/.test(body.pin)) {
      return response2({ error: "Enter a four-digit PIN." }, 400);
    }
    if (env2.ARCADE_DIRECTORY) {
      const directory = env2.ARCADE_DIRECTORY.get(
        env2.ARCADE_DIRECTORY.idFromName("arcade-directory")
      );
      const bypassResponse = await directory.fetch(
        new Request("https://directory/arcade/pin-bypass")
      );
      if (!bypassResponse.ok) {
        throw new Error("Could not read the Arcade PIN bypass setting.");
      }
      const bypass = await bypassResponse.json();
      if (bypass.disabled === true) {
        return response2({ verified: true, pinDisabled: true }, 200);
      }
    }
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env2.DB.prepare(
      `CREATE TABLE IF NOT EXISTS arcade_pin_attempts (
        ip_address TEXT PRIMARY KEY,
        attempts INTEGER NOT NULL,
        window_started_at INTEGER NOT NULL
      )`
    ).run();
    const now = Date.now();
    const ipAddress = request.headers.get("CF-Connecting-IP") || "unknown";
    await env2.DB.prepare(
      "DELETE FROM arcade_pin_attempts WHERE window_started_at <= ?"
    ).bind(now - ATTEMPT_WINDOW_MS).run();
    const attempt = await env2.DB.prepare(
      "SELECT attempts, window_started_at FROM arcade_pin_attempts WHERE ip_address = ?"
    ).bind(ipAddress).first();
    if (attempt && now - Number(attempt.window_started_at) < ATTEMPT_WINDOW_MS && Number(attempt.attempts) >= MAX_PIN_ATTEMPTS) {
      const retryAfterSec = Math.ceil(
        (Number(attempt.window_started_at) + ATTEMPT_WINDOW_MS - now) / 1e3
      );
      return response2({
        error: `Too many attempts. Try again in ${retryAfterSec} seconds.`
      }, 429);
    }
    const isActiveWindow = attempt && now - Number(attempt.window_started_at) < ATTEMPT_WINDOW_MS;
    const nextAttemptCount = isActiveWindow ? Number(attempt.attempts) + 1 : 1;
    const windowStartedAt = isActiveWindow ? Number(attempt.window_started_at) : now;
    await env2.DB.prepare(
      `INSERT INTO arcade_pin_attempts (ip_address, attempts, window_started_at)
       VALUES (?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         attempts = excluded.attempts,
         window_started_at = excluded.window_started_at`
    ).bind(ipAddress, nextAttemptCount, windowStartedAt).run();
    const setting = await env2.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'arcade_demo_pin'"
    ).first();
    const expectedPin = setting?.value || DEFAULT_ARCADE_PIN;
    if (body.pin !== expectedPin) {
      return response2({ error: "That PIN did not match. Please try again." }, 401);
    }
    await env2.DB.prepare(
      "DELETE FROM arcade_pin_attempts WHERE ip_address = ?"
    ).bind(ipAddress).run();
    return response2({ verified: true }, 200);
  } catch (error3) {
    console.error("Arcade PIN verification failed:", error3);
    return response2({ error: "Could not verify the Arcade PIN right now." }, 500);
  }
}
__name(onRequestPost18, "onRequestPost18");
__name2(onRequestPost18, "onRequestPost");
var strikeTracker = /* @__PURE__ */ new Map();
var requestEventsTableInitPromise = null;
var ensureRequestEventsTable = /* @__PURE__ */ __name2((env2) => {
  if (!env2?.DB) return Promise.resolve();
  if (!requestEventsTableInitPromise) {
    requestEventsTableInitPromise = (async () => {
      await env2.DB.prepare(
        `CREATE TABLE IF NOT EXISTS request_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          ip_address TEXT,
          path TEXT,
          method TEXT,
          user_agent TEXT,
          country TEXT,
          city TEXT,
          asn TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
      ).run();
    })().catch(() => {
      requestEventsTableInitPromise = null;
    });
  }
  return requestEventsTableInitPromise;
}, "ensureRequestEventsTable");
var shouldTrackRequest = /* @__PURE__ */ __name2((request) => {
  const url = new URL(request.url);
  const path = url.pathname.toLowerCase();
  const method = request.method.toUpperCase();
  if (!["GET", "POST"].includes(method)) return false;
  if (path.startsWith("/favicon") || path.startsWith("/robots.txt")) return false;
  if (/\.(css|js|map|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|mp4|webm)$/i.test(path)) {
    return false;
  }
  return true;
}, "shouldTrackRequest");
var logRequestEvent = /* @__PURE__ */ __name2(async (request, env2) => {
  if (!env2?.DB || !shouldTrackRequest(request)) return;
  await ensureRequestEventsTable(env2);
  const url = new URL(request.url);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  const country = request.headers.get("cf-ipcountry") || request.cf?.country || null;
  const city = request.cf?.city || null;
  const asn = String(request.cf?.asn || "");
  await env2.DB.prepare(
    `INSERT INTO request_events (ip_address, path, method, user_agent, country, city, asn)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(ip, url.pathname, request.method.toUpperCase(), userAgent, country, city, asn).run();
  await env2.DB.prepare(
    "DELETE FROM request_events WHERE datetime(created_at) < datetime('now', '-24 hours')"
  ).run();
}, "logRequestEvent");
async function onRequest(context2) {
  const { request, env: env2 } = context2;
  const url = new URL(request.url);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const path = url.pathname.toLowerCase();
  const forbiddenPaths = [".env", ".git", "/config", "/stripe", "/wp-admin", "/etc/"];
  const isForbidden = forbiddenPaths.some((p) => path.includes(p));
  context2.waitUntil(logRequestEvent(request, env2));
  if (isForbidden) {
    const now = Date.now();
    const visitorData = strikeTracker.get(ip) || { count: 0, lastHit: 0 };
    if (now - visitorData.lastHit > 1e4) {
      visitorData.count = 0;
    }
    visitorData.count += 1;
    visitorData.lastHit = now;
    strikeTracker.set(ip, visitorData);
    if (visitorData.count >= 3) {
      context2.waitUntil(
        fetch(env2.DISCORD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `\u{1F6A8} **SKID BANNED (3 STRIKES)** \u{1F6A8}
**IP:** \`${ip}\`
**Last Path:** \`${path}\`
**Action:** FBI Screen Deployed.`
          })
        })
      );
      return new Response(null, {
        status: 302,
        headers: {
          "Location": "/",
          "Set-Cookie": "visitor_type=skid; Path=/; Max-Age=86400; SameSite=Lax"
        }
      });
    }
    return new Response("Not Found", { status: 404 });
  }
  return context2.next();
}
__name(onRequest, "onRequest");
__name2(onRequest, "onRequest");
var routes = [
  {
    routePath: "/api/admin-diagnostics",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/admin-operations",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/admin-settings",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/admin-settings",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/arcade-catalog",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/api/arcade-catalog",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/arcade-chat-admin",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/api/arcade-chat-admin",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/arcade-pin-bypass",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  },
  {
    routePath: "/api/arcade-pin-bypass",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/api/ban-asn",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost5]
  },
  {
    routePath: "/api/ban-ip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost6]
  },
  {
    routePath: "/api/chat",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet7]
  },
  {
    routePath: "/api/chat",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost7]
  },
  {
    routePath: "/api/check-ban",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet8]
  },
  {
    routePath: "/api/delete-all-names",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost8]
  },
  {
    routePath: "/api/delete-name",
    mountPath: "/api",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete]
  },
  {
    routePath: "/api/delete-names-by-ip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost9]
  },
  {
    routePath: "/api/get-banned-asns",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet9]
  },
  {
    routePath: "/api/get-banned-ips",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet10]
  },
  {
    routePath: "/api/get-names",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet11]
  },
  {
    routePath: "/api/leaderboard",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet12]
  },
  {
    routePath: "/api/multiplayer",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet13]
  },
  {
    routePath: "/api/multiplayer",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost10]
  },
  {
    routePath: "/api/photography",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet14]
  },
  {
    routePath: "/api/photography",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost11]
  },
  {
    routePath: "/api/profile",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost12]
  },
  {
    routePath: "/api/rooms",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet15]
  },
  {
    routePath: "/api/score",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost13]
  },
  {
    routePath: "/api/site-status",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet16]
  },
  {
    routePath: "/api/submit-name",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost14]
  },
  {
    routePath: "/api/unban-asn",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost15]
  },
  {
    routePath: "/api/unban-ip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost16]
  },
  {
    routePath: "/api/verify-admin",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost17]
  },
  {
    routePath: "/api/verify-arcade-pin",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost18]
  },
  {
    routePath: "/",
    mountPath: "/",
    method: "",
    middlewares: [onRequest],
    modules: []
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count3 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count3--;
          if (count3 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count3++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count3)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
__name2(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env2, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context2 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env2,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response3 = await handler(context2);
        if (!(response3 instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response3);
      } else if ("ASSETS") {
        const response3 = await env2["ASSETS"].fetch(request);
        return cloneResponse(response3);
      } else {
        const response3 = await fetch(request);
        return cloneResponse(response3);
      }
    }, "next");
    try {
      return await next();
    } catch (error3) {
      if (isFailOpen) {
        const response3 = await env2["ASSETS"].fetch(request);
        return cloneResponse(response3);
      }
      throw error3;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response3) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response3.status) ? null : response3.body,
    response3
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } catch (e) {
    const error3 = reduceError(e);
    const body = JSON.stringify(error3);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env2, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env2, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env2, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env2, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env2, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env2, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env2, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env2, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env2, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env2, ctx) => {
      this.env = env2;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env2, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env2);
  } catch (e) {
    const error3 = reduceError2(e);
    const body = JSON.stringify(error3);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-vQwvcp/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env2, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env2, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env2, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env2, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-vQwvcp/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env2, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env2, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env2, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env2, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env2, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env2, ctx) => {
      this.env = env2;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.6580562843350862.js.map
