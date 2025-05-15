import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';

class EditProfileState extends Equatable {
  final String selectedImage;

  final bool isLoading;
  final ProgressStatus<UserData> status;

  @override
  List<Object?> get props => [selectedImage, isLoading, status];

  const EditProfileState({
    this.selectedImage = '',
    this.isLoading = false,
    this.status = const ProgressStatus.initial(),
  });

  EditProfileState copyWith({String? selectedImage, bool? isLoading, ProgressStatus<UserData>? status}) {
    return EditProfileState(
      selectedImage: selectedImage ?? this.selectedImage,
      isLoading: isLoading ?? this.isLoading,
      status: status ?? this.status,
    );
  }
}
