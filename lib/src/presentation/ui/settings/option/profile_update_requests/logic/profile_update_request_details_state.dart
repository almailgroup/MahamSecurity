import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';

class ProfileUpdateRequestDetailsState extends Equatable {
  const ProfileUpdateRequestDetailsState({
    this.item,
    this.loading = false,
  });

  final ProfileUpdateRequestModel? item;
  final bool loading;

  ProfileUpdateRequestDetailsState copyWith({
    ProfileUpdateRequestModel? item,
    bool? loading,
  }) {
    return ProfileUpdateRequestDetailsState(
      item: item ?? this.item,
      loading: loading ?? this.loading,
    );
  }

  @override
  List<Object?> get props => [item, loading];
}
