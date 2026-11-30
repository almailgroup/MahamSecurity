import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/instruction_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:vsc_quill_delta_to_html/vsc_quill_delta_to_html.dart';

import 'add_instruction_state.dart';

base class AddInstructionCubit extends BaseCubit<AddInstructionState> {
  AddInstructionCubit({
    this.args,
    required CompanyRepository companyRepository,
    required InstructionRepository instructionRepository,
    required UserRepository userRepository,
    required LoadingHandler loadingHandler,
  }) : _instructionRepository = instructionRepository,
       _companyRepository = companyRepository,
       _userRepository = userRepository,
       _loadingHandler = loadingHandler,
       super(
         AddInstructionState(
           args: args,
           title: ExtraInput.pure(args?.title),
           description: ExtraInput.pure(args?.description),
           instructionQuillController: quill.QuillController.basic(),
         ),
       );

  final AddInstructionArgs? args;
  final InstructionRepository _instructionRepository;
  final CompanyRepository _companyRepository;
  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;
  late final quill.QuillController quillController;

  Future<void> onAddInstruction() async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final deltaJson = state.instructionQuillController.document.toDelta().toJson();
      final converter = QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail());
      final htmlDescription = converter.convert();
      final result = await processRequest(
        () => _instructionRepository.createInstruction(
          request: InstructionRequest(
            site: state.selectSite?.id,
            title: state.title.value.trim(),
            description: htmlDescription,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> onUpdateInstruction() async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final deltaJson = state.instructionQuillController.document.toDelta().toJson();
      final converter = QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail());
      final htmlDescription = converter.convert();
      final result = await processRequest(
        () => _instructionRepository.updateInstruction(
          request: InstructionRequest(
            id: state.args?.instructionId ?? '',
            site: state.selectSite?.id,
            title: state.title.value.trim(),
            description: htmlDescription,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void initializeController(quill.QuillController quillController) {
    emit(state.copyWith(instructionQuillController: quillController));
  }

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value, minLength: 10)));
  }

  void onSiteChanged(SiteData value) {
    emit(state.copyWith(selectSite: value));
  }

  Future<void> getSitesList() async {
    final userType = UserType.fromValue(_userRepository.getCurrentUser()?.userType);
    if (userType == UserType.siteSupervisor) {
      final user = _userRepository.getCurrentUser();
      if (user?.id != null) {
        final site = SiteData(
          id: user!.id!,
          name: user.name,
          email: user.email,
          isActive: user.isActive ?? ActiveStatus.active.value,
        );
        emit(state.copyWith(sitesList: [site], selectSite: site, sitesLoaded: true));
      } else {
        emit(state.copyWith(sitesLoaded: true));
      }
      return;
    }

    final result = await processRequest(
      () => _companyRepository.getSiteList(limit: 0, page: 0),
      loadingHandler: _loadingHandler.handleLoading,
    );
    if (result != null) {
      SiteData? selectSite;
      if (state.args?.moduleType == InstructionActionType.edit.value) {
        selectSite = result.firstWhereOrNull((e) => e.id == state.args?.site);
      }
      emit(state.copyWith(sitesList: result, selectSite: selectSite, sitesLoaded: true));
    } else {
      emit(state.copyWith(sitesLoaded: true));
    }
  }
}
