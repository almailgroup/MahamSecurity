import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddInstructionState extends Equatable with FormzMixin {
  final AddInstructionArgs? args;
  final SiteData? selectSite;
  final List<SiteData> sitesList;
  final ExtraInput title;
  final ExtraInput description;
  final ProgressStatus<bool> status;
  final quill.QuillController instructionQuillController;
  final bool sitesLoaded;

  bool get hasActiveSite => sitesList.any((e) => e.isActive == ActiveStatus.active.value);

  bool get hasInactiveAssignedSite {
    final siteId = args?.site;
    if (siteId.isNullOrEmpty) return false;
    final assignedSite = sitesList.firstWhereOrNull((e) => e.id == siteId);
    return assignedSite == null || assignedSite.isActive != ActiveStatus.active.value;
  }

  bool get hasMissingPrerequisites {
    if (!sitesLoaded) return false;
    if (!hasActiveSite) return true;
    if (hasInactiveAssignedSite) return true;
    return false;
  }

  @override
  List<Object?> get props => [
    args,
    selectSite,
    sitesList,
    title,
    description,
    status,
    instructionQuillController,
    sitesLoaded,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [title, description];

  const AddInstructionState({
    this.args,
    this.selectSite,
    this.sitesList = const [],
    this.title = const ExtraInput.pure(),
    this.description = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    required this.instructionQuillController,
    this.sitesLoaded = false,
  });

  AddInstructionState copyWith({
    AddInstructionArgs? args,
    SiteData? selectSite,
    List<SiteData>? sitesList,
    ExtraInput? title,
    ExtraInput? description,
    ProgressStatus<bool>? status,
    quill.QuillController? instructionQuillController,
    bool? sitesLoaded,
  }) {
    return AddInstructionState(
      args: args ?? this.args,
      selectSite: selectSite ?? this.selectSite,
      sitesList: sitesList ?? this.sitesList,
      title: title ?? this.title,
      description: description ?? this.description,
      status: status ?? this.status,
      instructionQuillController: instructionQuillController ?? this.instructionQuillController,
      sitesLoaded: sitesLoaded ?? this.sitesLoaded,
    );
  }
}
