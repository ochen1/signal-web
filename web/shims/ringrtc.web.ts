// Copyright 2026 Signal Web contributors
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Browser stub for @signalapp/ringrtc.
 *
 * Calls are not supported in v1 of Signal Web; this shim provides inert
 * implementations so the rest of the app (Redux state, message list,
 * CallLink, etc.) can load without error. Method calls on calling objects
 * will no-op or throw descriptive errors at runtime.
 *
 * Enums are copied verbatim from node_modules/@signalapp/ringrtc/dist for
 * correct numeric values in stored data.
 */

// ---- Enums (copied from dist for correct values) ----

export enum ConnectionState {
  NotConnected = 0,
  Connecting = 1,
  Connected = 2,
  Reconnecting = 3,
}

export enum JoinState {
  NotJoined = 0,
  Joining = 1,
  Pending = 2,
  Joined = 3,
}

export enum SpeechEvent {
  StoppedSpeaking = 0,
  LowerHandSuggestion = 1,
}

export enum CallMessageUrgency {
  Droppable = 0,
  HandleImmediately = 1,
}

export enum RingUpdate {
  Requested = 0,
  ExpiredRequest = 1,
  AcceptedOnAnotherDevice = 2,
  DeclinedOnAnotherDevice = 3,
  BusyLocally = 4,
  BusyOnAnotherDevice = 5,
  CancelledByRinger = 6,
}

export enum HttpMethod {
  Get = 0,
  Put = 1,
  Post = 2,
  Delete = 3,
}

export enum GroupCallKind {
  SignalGroup = 0,
  CallLink = 1,
}

export enum OfferType {
  AudioCall = 0,
  VideoCall = 1,
}

export enum HangupType {
  Normal = 0,
  Accepted = 1,
  Declined = 2,
  Busy = 3,
  NeedPermission = 4,
}

export enum DataMode {
  Low = 0,
  Normal = 1,
}

export enum RingCancelReason {
  DeclinedByUser = 0,
  Busy = 1,
}

export enum CallState {
  Prering = 'idle',
  Ringing = 'ringing',
  Accepted = 'connected',
  Reconnecting = 'connecting',
  Ended = 'ended',
}

export enum CallEndReason {
  LocalHangup = 0,
  RemoteHangup = 1,
  RemoteHangupNeedPermission = 2,
  RemoteHangupAccepted = 3,
  RemoteHangupDeclined = 4,
  RemoteHangupBusy = 5,
  RemoteBusy = 6,
  RemoteGlare = 7,
  RemoteReCall = 8,
  Timeout = 9,
  InternalFailure = 10,
  SignalingFailure = 11,
  ConnectionFailure = 12,
  AppDroppedCall = 13,
  DeviceExplicitlyDisconnected = 14,
  ServerExplicitlyDisconnected = 15,
  DeniedRequestToJoinCall = 16,
  RemovedFromCall = 17,
  CallManagerIsBusy = 18,
  SfuClientFailedToJoin = 19,
  FailedToCreatePeerConnectionFactory = 20,
  FailedToNegotiatedSrtpKeys = 21,
  FailedToCreatePeerConnection = 22,
  FailedToStartPeerConnection = 23,
  FailedToUpdatePeerConnection = 24,
  FailedToSetMaxSendBitrate = 25,
  IceFailedWhileConnecting = 26,
  IceFailedAfterConnected = 27,
  ServerChangedDemuxId = 28,
  HasMaxDevices = 29,
}

export enum CallRejectReason {
  GlareHandlingFailure = 0,
  ReceivedOfferExpired = 1,
  ReceivedOfferWhileActive = 2,
  ReceivedOfferWithGlare = 3,
}

export enum CallLogLevel {
  Off = 0,
  Error = 1,
  Warn = 2,
  Info = 3,
  Debug = 4,
  Trace = 5,
}

export enum CallLinkRestrictions {
  None = 0,
  AdminApproval = 1,
  Unknown = 2,
}

export const PeekStatusCodes = {
  EXPIRED_CALL_LINK: 703,
  INVALID_CALL_LINK: 704,
} as const;

export enum VideoPixelFormatEnum {
  I420 = 0,
  NV12 = 1,
  Rgba = 2,
}

// ---- Classes ----

export class NetworkRoute {
  localAdapterType: number = 0;
}

export class ReceivedAudioLevel {
  constructor(
    public demuxId: number,
    public level: number
  ) {}
}

export class LocalDeviceState {
  connectionState = ConnectionState.NotConnected;
  joinState = JoinState.NotJoined;
  audioMuted = true;
  videoMuted = true;
  audioLevel = 0;
  presenting = false;
  sharingScreen = false;
  networkRoute = new NetworkRoute();
  demuxId?: number;
}

export class RemoteDeviceState {
  audioLevel = 0;
  isHigherResolutionPending = false;
  videoAspectRatio?: number;
  audioMuted?: boolean;
  videoMuted?: boolean;
  presenting?: boolean;
  sharingScreen?: boolean;
  handRaisedAt?: number;
  raiseHandLatencyMs?: number;
  addedTime?: number;
  speakerTime?: number;
  mediaKeysReceived: boolean;
  constructor(
    public demuxId: number,
    public userId: Uint8Array,
    addedTime?: number,
    speakerTime?: number,
    mediaKeysReceived?: boolean
  ) {
    this.addedTime = addedTime;
    this.speakerTime = speakerTime;
    this.mediaKeysReceived = mediaKeysReceived ?? false;
  }
}

export class GroupMemberInfo {
  constructor(
    public userId: Uint8Array,
    public userIdCipherText: Uint8Array
  ) {}
}

export class VideoRequest {
  constructor(
    public demuxId: number,
    public width: number,
    public height: number,
    public framerate?: number
  ) {}
}

export class CallingMessage {}
export class OpaqueMessage {}

export class OfferMessage {
  constructor(
    public callId: bigint,
    public type: OfferType,
    public opaque?: Uint8Array
  ) {}
}

export class AnswerMessage {
  constructor(
    public callId: bigint,
    public opaque?: Uint8Array
  ) {}
}

export class IceCandidateMessage {
  constructor(
    public callId: bigint,
    public opaque?: Uint8Array
  ) {}
}

export class BusyMessage {
  constructor(public callId: bigint) {}
}

export class HangupMessage {
  constructor(
    public callId: bigint,
    public type?: HangupType,
    public deviceId?: number
  ) {}
}

function notSupported(method: string): never {
  throw new Error(`ringrtc shim: ${method}() is not supported in Signal Web v1 (calls stubbed)`);
}

export class Call {
  constructor(
    public callId: bigint,
    public remoteUserId: Uint8Array,
    public isIncoming: boolean,
    public isVideoCall: boolean,
    public state: CallState,
    public outgoingAudioEnabled: boolean,
    public outgoingVideoEnabled: boolean
  ) {}

  hangup(): void { notSupported('Call.hangup'); }
  accept(): void { notSupported('Call.accept'); }
  sendVideoFrame(_width: number, _height: number, _format: VideoPixelFormatEnum, _buffer: Buffer): void { notSupported('Call.sendVideoFrame'); }
  receiveVideoFrame(_buffer: Buffer, _maxWidth: number, _maxHeight: number): [number, number] | undefined { return undefined; }
  ignore(): void { notSupported('Call.ignore'); }
}

export class GroupCall {
  private _localDeviceState = new LocalDeviceState();
  constructor(
    _kind: GroupCallKind,
    _callManager: unknown,
    _observer: unknown,
    _clientId: number
  ) {}

  getKind(): GroupCallKind { return GroupCallKind.SignalGroup; }
  connect(): void { notSupported('GroupCall.connect'); }
  join(): void { notSupported('GroupCall.join'); }
  leave(): void { notSupported('GroupCall.leave'); }
  disconnect(): void { notSupported('GroupCall.disconnect'); }
  getLocalDeviceState(): LocalDeviceState { return this._localDeviceState; }
  getRemoteDeviceStates(): Array<RemoteDeviceState> | undefined { return undefined; }
  getPeekInfo(): unknown { return undefined; }
  getCallId(): bigint | undefined { return undefined; }
  setOutgoingAudioMuted(_muted: boolean): void {}
  setOutgoingAudioMutedRemotely(_source: number): void {}
  sendRemoteMuteRequest(_target: number): void {}
  react(_value: string): void {}
  raiseHand(_raise: boolean): void {}
  setOutgoingVideoMuted(_muted: boolean): void {}
  setPresenting(_presenting: boolean): void {}
  setOutgoingVideoIsScreenShare(_isScreenShare: boolean): void {}
  ringAll(): void {}
  resendMediaKeys(): void {}
  setDataMode(_dataMode: DataMode): void {}
  requestVideo(_resolutions: Array<VideoRequest>, _activeSpeakerHeight: number): void {}
  approveUser(_otherUserId: Uint8Array): void {}
  denyUser(_otherUserId: Uint8Array): void {}
  removeClient(_otherClientDemuxId: number): void {}
  blockClient(_otherClientDemuxId: number): void {}
  setGroupMembers(_members: Array<GroupMemberInfo>): void {}
  setMembershipProof(_proof: Uint8Array): void {}
  sendVideoFrame(_width: number, _height: number, _format: VideoPixelFormatEnum, _buffer: Buffer): void {}
  getVideoSource(_remoteDemuxId: number): VideoFrameSource { return new VideoFrameSource(); }
  setRtcStatsInterval(_intervalMillis: number): void {}
  get clientId(): number { return 0; }
}

export class VideoFrameSource {
  receiveVideoFrame(_buffer: Buffer, _maxWidth: number, _maxHeight: number): [number, number] | undefined {
    return undefined;
  }
}

export class VideoFrameSender {
  sendVideoFrame(_width: number, _height: number, _format: VideoPixelFormatEnum, _buffer: Buffer): void {}
}

export class CallLinkRootKey {
  bytes: Uint8Array;
  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }
  static parse(_str: string): CallLinkRootKey {
    notSupported('CallLinkRootKey.parse');
  }
  static fromBytes(bytes: Uint8Array): CallLinkRootKey {
    return new CallLinkRootKey(bytes);
  }
  static generate(): CallLinkRootKey {
    notSupported('CallLinkRootKey.generate');
  }
  static generateAdminPassKey(): Uint8Array {
    notSupported('CallLinkRootKey.generateAdminPassKey');
  }
  deriveRoomId(): Uint8Array {
    notSupported('CallLinkRootKey.deriveRoomId');
  }
  toString(): string {
    notSupported('CallLinkRootKey.toString');
  }
}

export class CallLinkState {
  constructor(
    public name: string,
    public restrictions: CallLinkRestrictions,
    public revoked: boolean,
    public expiration: Date,
    public rootKey: CallLinkRootKey | undefined
  ) {}
}

export class CallSummary {
  constructor(public data: unknown) {}
}

export class QualityStats {
  constructor(public data: unknown) {}
}

export class AudioDevice {
  constructor(
    public name: string,
    public index: number,
    public uniqueId: string,
    public i18nKey?: string
  ) {}
}

export interface PeekInfo {
  eraId?: string;
  maxDevices?: number;
  deviceCountIncludingPendingDevices?: number;
  deviceCountExcludingPendingDevices?: number;
  creator?: Uint8Array;
  pendingUsers?: Array<Uint8Array>;
  joinedMembers?: Array<Uint8Array>;
}

export function callIdFromEra(_eraId: string): bigint {
  notSupported('callIdFromEra');
}

export function callIdFromRingId(ringId: bigint): bigint {
  return ringId;
}

export function videoPixelFormatToEnum(_format: number): VideoPixelFormatEnum {
  return VideoPixelFormatEnum.I420;
}

class RingRTCTypeStub {
  handleCallingMessage(): void {}
  startOutgoingCall(): Call | null { return null; }
  startCallingLobby(): void {}
  stopCallingLobby(): void {}
  isCallActive(): boolean { return false; }
  onMessage(): void {}
  onSendOffer(): void {}
  onSendAnswer(): void {}
  onSendIceCandidates(): void {}
  onSendHangup(): void {}
  onSendBusy(): void {}
  setSelfUuid(): void {}
  peekGroupCall(): Promise<PeekInfo> { return Promise.resolve({}); }
  peekCallLinkCall(): Promise<PeekInfo> { return Promise.resolve({}); }
  getGroupCall(): GroupCall | undefined { return undefined; }
  startGroupCall(): GroupCall | undefined { return undefined; }
  joinGroupCall(): void {}
  getAudioInputs(): Promise<Array<AudioDevice>> { return Promise.resolve([]); }
  setAudioInput(): void {}
  getAudioOutputs(): Promise<Array<AudioDevice>> { return Promise.resolve([]); }
  setAudioOutput(): void {}
  setOutgoingAudioEnabled(): void {}
  setOutgoingVideoEnabled(): void {}
  setOutgoingVideoIsScreenShare(): void {}
  sendVideoFrame(): void {}
  receiveVideoFrame(): [number, number] | undefined { return undefined; }
  receiveGroupCallVideoFrame(): [number, number] | undefined { return undefined; }
  readCallLink(): void {}
  createCallLink(): void {}
  updateCallLink(): void {}
  deleteCallLink(): void {}
  handleCallLinkUpdate(): void {}
}

// Any method not explicitly stubbed above becomes a no-op returning
// undefined, so upstream calling code never crashes on a missing member
// (e.g. RingRTC.setConfig at startup).
export const RingRTC = new Proxy(new RingRTCTypeStub(), {
  get(target, prop, receiver) {
    if (prop in target) {
      return Reflect.get(target, prop, receiver);
    }
    if (typeof prop === 'string') {
      return () => undefined;
    }
    return undefined;
  },
}) as RingRTCTypeStub & Record<string, (...args: Array<unknown>) => unknown>;
export { RingRTCTypeStub as RingRTCType };

export default {
  RingRTC,
  ConnectionState,
  JoinState,
  SpeechEvent,
  CallMessageUrgency,
  RingUpdate,
  HttpMethod,
  GroupCallKind,
  OfferType,
  HangupType,
  DataMode,
  RingCancelReason,
  CallState,
  CallEndReason,
  CallRejectReason,
  CallLogLevel,
  CallLinkRestrictions,
  PeekStatusCodes,
  VideoPixelFormatEnum,
  NetworkRoute,
  ReceivedAudioLevel,
  LocalDeviceState,
  RemoteDeviceState,
  GroupMemberInfo,
  VideoRequest,
  CallingMessage,
  OpaqueMessage,
  OfferMessage,
  AnswerMessage,
  IceCandidateMessage,
  BusyMessage,
  HangupMessage,
  Call,
  GroupCall,
  VideoFrameSource,
  VideoFrameSender,
  CallLinkRootKey,
  CallLinkState,
  CallSummary,
  QualityStats,
  AudioDevice,
  callIdFromEra,
  callIdFromRingId,
  videoPixelFormatToEnum,
};
