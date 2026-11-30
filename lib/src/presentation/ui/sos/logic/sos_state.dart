import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class SosState extends Equatable with FormzMixin {
  final bool isSos;

  /// Number of SOS activations within the current 5-minute window.
  /// Notes become mandatory when [sosCountInWindow] > 2.
  final int sosCountInWindow;

  /// Epoch ms when the current 5-min window started (0 = no active window).
  /// Persisted so the timer survives app restarts.
  final int windowStartMs;

  final ProgressStatus<bool> status;
  final ProgressStatus<bool> fetchCurrentLocationStatus;
  final ExtraInput message;
  final String? address;
  final String? street;
  final String? city;
  final String? state;
  final String? country;
  final String? zipCode;
  final LatLng? coordinates;

  @override
  List<Object?> get props => [
    isSos,
    sosCountInWindow,
    windowStartMs,
    status,
    fetchCurrentLocationStatus,
    message,
    address,
    street,
    city,
    state,
    country,
    zipCode,
    coordinates,
  ];

  const SosState({
    this.isSos = false,
    this.sosCountInWindow = 0,
    this.windowStartMs = 0,
    this.status = const ProgressStatus.initial(),
    this.fetchCurrentLocationStatus = const ProgressStatus.initial(),
    this.message = const ExtraInput.pure(),
    this.address,
    this.street,
    this.city,
    this.state,
    this.country,
    this.zipCode,
    this.coordinates,
  });

  @override
  List<FormzInput<Object, Object?>> get inputs => [message];

  SosState copyWith({
    bool? isSos,
    int? sosCountInWindow,
    int? windowStartMs,
    ProgressStatus<bool>? status,
    ProgressStatus<bool>? fetchCurrentLocationStatus,
    ExtraInput? message,
    String? address,
    String? street,
    String? city,
    String? state,
    String? country,
    String? zipCode,
    LatLng? coordinates,
  }) {
    return SosState(
      isSos: isSos ?? this.isSos,
      sosCountInWindow: sosCountInWindow ?? this.sosCountInWindow,
      windowStartMs: windowStartMs ?? this.windowStartMs,
      status: status ?? this.status,
      fetchCurrentLocationStatus: fetchCurrentLocationStatus ?? this.fetchCurrentLocationStatus,
      message: message ?? this.message,
      address: address ?? this.address,
      street: street ?? this.street,
      city: city ?? this.city,
      state: state ?? this.state,
      country: country ?? this.country,
      zipCode: zipCode ?? this.zipCode,
      coordinates: coordinates ?? this.coordinates,
    );
  }
}
