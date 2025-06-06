import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';

final class SosState extends Equatable {
  final bool isSos;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => [isSos, status];

  const SosState({this.isSos = false, this.status = const ProgressStatus.initial()});

  SosState copyWith({bool? isSos, ProgressStatus<bool>? status}) {
    return SosState(isSos: isSos ?? this.isSos, status: status ?? this.status);
  }
}
