import 'package:equatable/equatable.dart';

class SosState extends Equatable {
  final bool _isRunning;
  final int _remainingSeconds;

  const SosState._(this._isRunning, this._remainingSeconds);

  /// Initial/Idle state
  const factory SosState.idle() = _Idle;

  /// Running state with X seconds remaining
  const factory SosState.running(int remainingSeconds) = _Running;

  bool get isIdle => !_isRunning;
  bool get isRunning => _isRunning;
  int get remainingSeconds => _remainingSeconds;

  @override
  List<Object?> get props => [_isRunning, _remainingSeconds];
}

class _Idle extends SosState {
  const _Idle() : super._(false, 0);
}

class _Running extends SosState {
  const _Running(int remainingSeconds) : super._(true, remainingSeconds);
}
