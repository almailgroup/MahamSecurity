import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/data.dart';

sealed class GuardDetailsState extends Equatable {
  const GuardDetailsState();

  @override
  List<Object?> get props => [];
}

final class GuardDetailsInitial extends GuardDetailsState {}

final class GuardDetailsLoading extends GuardDetailsState {}

final class GuardDetailsSuccess extends GuardDetailsState {
  final GuardResponseData guardDetails;
  final String? siteName;

  const GuardDetailsSuccess(this.guardDetails, {this.siteName});

  @override
  List<Object?> get props => [guardDetails, siteName];
}

final class GuardDetailsFailure extends GuardDetailsState {
  final String message;

  const GuardDetailsFailure(this.message);

  @override
  List<Object?> get props => [message];
}
