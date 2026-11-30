import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/utils/enum.dart';

class FeedbackState extends Equatable {
  const FeedbackState({
    this.selectedTopic,
    this.selectedRating,
    this.description = '',
    this.status = const ProgressStatusInitial<bool>(),
  });

  final FeedbackTopic? selectedTopic;
  final FeedbackRating? selectedRating;
  final String description;
  final ProgressStatus<bool> status;

  bool get isValid =>
      selectedTopic != null && selectedRating != null && description.trim().isNotEmpty && description.length <= 300;

  FeedbackState copyWith({
    FeedbackTopic? selectedTopic,
    FeedbackRating? selectedRating,
    String? description,
    ProgressStatus<bool>? status,
  }) {
    return FeedbackState(
      selectedTopic: selectedTopic ?? this.selectedTopic,
      selectedRating: selectedRating ?? this.selectedRating,
      description: description ?? this.description,
      status: status ?? this.status,
    );
  }

  @override
  List<Object?> get props => [selectedTopic, selectedRating, description, status];
}
