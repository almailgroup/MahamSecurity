import 'package:flutter/cupertino.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:html/parser.dart' as html_parser;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:vsc_quill_delta_to_html/vsc_quill_delta_to_html.dart';

base class AddLeavePolicyCubit extends BaseCubit<AddLeavePolicyState> {
  AddLeavePolicyCubit({this.args, required CompanyRepository companyRepository, required LoadingHandler loadingHandler})
    : _loadingHandler = loadingHandler,
      _companyRepository = companyRepository,
      super(AddLeavePolicyState(args: args, leavePolicyQuillController: quill.QuillController.basic()));

  final LeavePolicyRequest? args;
  final CompanyRepository _companyRepository;

  final LoadingHandler _loadingHandler;

  void onPolicyChanged(String value) {
    emit(state.copyWith(leavePolicy: ExtraInput.dirty(value, minLength: 10)));
  }

  Future<void> getLeavePolicy(int leaveType, String language) async {
    try {
      final result = await processRequest(
        () => _companyRepository.getLeavePolicy(leaveType: leaveType, language: language),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null && (result.description?.isNotEmpty ?? false)) {
        final rawHtml = result.description ?? '';

        final delta = HtmlToDelta().convert(rawHtml, transformTableAsEmbed: false);
        final document = quill.Document.fromDelta(delta);
        final controller = quill.QuillController(
          document: document,
          selection: const TextSelection.collapsed(offset: 0),
        );
        final plainText = html_parser.parse(rawHtml).body?.text ?? '';
        emit(state.copyWith(leavePolicy: ExtraInput.pure(plainText), leavePolicyQuillController: controller));
      } else {
        final controller = quill.QuillController.basic();
        controller.addListener(() {
          final plainText = controller.document.toPlainText().trim();
          emit(state.copyWith(leavePolicy: ExtraInput.dirty(plainText)));
        });

        emit(state.copyWith(leavePolicy: const ExtraInput.pure(''), leavePolicyQuillController: controller));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void setQuillControllerListener() {
    state.leavePolicyQuillController.changes.listen((event) {
      final text = state.leavePolicyQuillController.document.toPlainText().trim();
      onPolicyChanged(text);
    });
  }

  Future<void> addLeavePolicy(int leaveType, String language) async {
    if (!state.isValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final deltaJson = state.leavePolicyQuillController.document.toDelta().toJson();
      final converter = QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail());
      final htmlDescription = converter.convert();
      final result = await processRequest(
        () => _companyRepository.addLeavePolicy(leaveType: leaveType, leavePolicy: htmlDescription, language: language),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
