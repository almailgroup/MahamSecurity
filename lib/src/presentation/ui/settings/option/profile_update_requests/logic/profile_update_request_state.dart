import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ProfileUpdateRequestState extends PaginationListState<ProfileUpdateRequestModel> {
  const ProfileUpdateRequestState({super.data, super.error, super.loading, super.reachAtEnd, this.selectedStatus});

  /// Currently selected filter tab. null = All
  final CompanyProfileUpdateRequestStatus? selectedStatus;

  @override
  List<Object?> get props => [...super.props, selectedStatus];

  @override
  ProfileUpdateRequestState copyWith({
    bool? loading,
    List<ProfileUpdateRequestModel>? data,
    bool? reachAtEnd,
    Object? error,
    CompanyProfileUpdateRequestStatus? selectedStatus,
    bool clearStatus = false,
  }) {
    return ProfileUpdateRequestState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      selectedStatus: clearStatus ? null : (selectedStatus ?? this.selectedStatus),
    );
  }
}
